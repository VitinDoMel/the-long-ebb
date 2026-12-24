// The rules of play: what each key does where Oona stands, how lamps are lit, how the tide answers, and when the tale ends.
import * as THREE from 'three';
import { Journey } from './journey.js';
import { HOME, LIGHTS, WONDERS, placeById } from '../places.js';
import { PICKUP, TIDES, EDGE, SHEET } from '../config.js';
import { Surge } from './surge.js';
import { Skiff } from './skiff.js';
import { Traveller } from './traveller.js';
import { World } from '../world/world.js';
import { Talk, pagesOf } from './talk.js';
import { Homecoming, lastWord, Portrait } from './homecoming.js';
import { BELLS } from '../characters/moon-bells.js';
import { Route } from './route.js';
import { Spyglass } from './spyglass.js';
import { FirstSteps } from './first-steps.js';
import { Chart } from '../view/chart.js';
import { CameraRig, orbitShot } from '../view/camera-rig.js';
import { TravellerModel } from '../characters/traveller-model.js';
import { groundHeight, groundNormal } from '../world/terrain.js';
import { floorAt } from './solids.js';
import { Homing } from './homing.js';
import { clock } from '../world/atmosphere.js';
import { lerp, wrapAngle } from '../kit/random.js';

/** Aunt Bask: the errand first, then one thing worth knowing each time she is asked. */
const BASK = [
  'There you are, Oona. Six lamps are dark, and the sea has lost its way home. Take the skiff. Wake Penny Light first: it is the nearest, and it is kind to beginners.',
  'Sail across the wind, not into it, and keep a hand on the sheet: haul in as you turn up to the wind, let out as you turn away. A full sail cracks; a bad one flogs.',
  'Old Marrow is the next, if you ask me. North-east of this hill and a good way east of the stranded ferry, standing in a ring of whalebone. It used to hum.',
  'Every lamp brings the water up, and the low places go under first. The skiff will carry one thing from the deep between two lamps, no more. So choose.',
  'When the water goes out too fast and the bell tolls, it is coming back higher. Be up, or be aboard.',
  'Moon bells follow the edge of the water. I rang all seven once, and the last one took me home.',
  'From the top of any lamp you can see half the world. Use your glass.',
];
const at = ({ x, y, z }) => ({ x, y, z });
const n = new THREE.Vector3();
const POINTS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
/** "600 metres to the south-east" */
function bearing(from, to) {
  const x = to.x - from.x,
    z = to.z - from.z,
    far = Math.hypot(x, z),
    m = far < 95 ? Math.max(1, Math.round(far / 10)) * 10 : Math.round(far / 100) * 100;
  return `${m < 1000 ? `${m} metres` : `${m / 1000} km`} to the ${POINTS[(Math.round(Math.atan2(z, x) / (Math.PI / 4)) + 8) % 8]}`;
}
/** Lights of the course to touch in a row before one gives up a lumen, and how many lumens they hold between two lamps. */
const SONG = { run: 24, gives: 2 };

export class Game {
  constructor(camera, input, hud, sound) {
    this.world = new World();
    this.camera = camera;
    this.input = input;
    this.hud = hud;
    this.sound = sound;
    this.mode = 'title';
    this.time = 0;
    this.freeze = 0;
    this.stepClock = 0;
    this.saveClock = 0;
    this.slack = this.trimmed = this.told = 0; // seconds of bad trim, times it was put right, times a hint was given
    this.stumped = 0; // seconds beside a machine that is getting nowhere
  }
  *build() {
    yield* this.world.build();
    const s = this.world.scene;
    this.traveller = new Traveller(new TravellerModel(s));
    this.traveller.raft = (x, z) => this.world.bells.deck(x, z);
    this.skiff = new Skiff(s);
    this.rig = new CameraRig(this.camera);
    this.glass = new Spyglass();
    this.route = new Route(s);
    this.chart = new Chart();
    this.steps = new FirstSteps(this.hud);
    this.talk = new Talk(this.hud, this.sound);
    this.traveller.loose = this.skiff.loose = this.world.loose;
    this.traveller.company = () => this.company();
    this.skiff.company = () => this.people(this.skiff.pos);
    this.fresh();
  }
  /** A new journey: Oona outside her door, the skiff at the ramp, the tide far out. */
  fresh() {
    this.journey = new Journey();
    this.surge = new Surge();
    this.traveller.place(HOME.x + 3, HOME.z - 40, -Math.PI / 2);
    this.skiff.place(HOME.x - 5, HOME.z - 44, -Math.PI / 2 - 0.35);
    this.rig.yaw = -Math.PI / 2 - 0.1;
    this.rig.pitch = 0.12;
    this.world.sea.setStep(0, true);
    this.chart.paint(TIDES[0], 0);
    this.chart.see(HOME.x, HOME.z, 380);
    this.chart.see(-190, 660, 300);
    this.aim(LIGHTS[0]);
  }
  /** Pick up a saved journey where it was left. */
  restore(saved) {
    const j = this.journey;
    j.restore(saved);
    for (const l of this.world.lighthouses.list) if (j.places[l.place.id].lit) l.lamp.light(true);
    this.world.sea.setStep(j.step, true);
    if (j.done) {
      const bones = placeById('grandmother');
      this.world.whales.gather(bones.x, bones.z);
      new Portrait(this.world.scene, bones);
    }
    this.chart.paint(TIDES[j.step], j.step);
    const e = saved.extra;
    if (e) {
      this.traveller.place(e.at[0], e.at[1]);
      this.skiff.place(e.skiff[0], e.skiff[1], e.skiff[2]);
      for (const [x, z, r] of e.seen) {
        this.chart.uncover(x, z, r);
      }
      for (const i of e.taken) if (this.world.lumens.list[i]) this.world.lumens.list[i].taken = true;
      clock.hour = e.hour;
      this.traveller.walked = e.walked;
      this.skiff.sailed = e.sailed;
    }
    this.useGifts();
    this.lead();
  }
  /** What the save needs beyond the journey itself: positions, the inked chart, lumens already taken. */
  extra() {
    const t = this.traveller,
      s = this.skiff;
    return {
      at: [t.pos.x, t.pos.z],
      skiff: [s.pos.x, s.pos.z, s.heading],
      seen: this.chart.stamps,
      taken: this.world.lumens.list.filter((l) => l.taken).map((l) => l.id),
      hour: clock.hour,
      walked: t.walked,
      sailed: s.sailed,
    };
  }
  /** Keepsakes that change how things handle: a better sail, higher wheels, a longer glide, a longer glass. */
  useGifts() {
    const g = this.journey.gifts;
    this.skiff.sailPower = g.has('sail') ? 1.18 : 1;
    this.skiff.climb = g.has('wheels') ? 1.9 : 1;
    this.traveller.cloak = g.has('cloak') ? 1.5 : 1;
    this.glass.power = g.has('lens') ? 1.7 : 1;
  }
  /** Mark a place to make for. The lights go there too, but only for the first lamp or on a guided journey. */
  aim(place) {
    this.target = place;
    this.route.plot(this.traveller.pos, this.led ? place : null, this.world.sea);
  }
  get led() {
    return this.journey.guided || !this.journey.lit;
  }
  /** What to make for next, when it is not the player's to find out. */
  lead() {
    const j = this.journey;
    this.aim(this.led || j.lit === 6 ? j.nextLamp(this.traveller.pos) : null);
  }
  /** Leave the title screen and start playing. */
  begin() {
    this.mode = 'play';
    if (this.journey.guided) this.guide(true);
    this.rig.scene = null;
    this.rig.focus.copy(this.traveller.pos).y += 1.55; // her eyes, not her feet
    if (!this.journey.boarded) {
      this.hud.banner('Year eleven without a sea', 'Lantern Head', 'Six lamps are dark. Wake them, and the water will know the way home.', 5);
    } else this.hud.banner('Back on course', placeById(this.target?.id)?.name ?? 'The Long Ebb', '', 2.5);
  }

  /** Write the journey down as it stands. */
  keepPlace() {
    this.journey.save(() => this.extra());
  }
  /** Guided: every lamp on the chart from the start, lights to the next one, and each thing explained as it comes up. */
  guide(on) {
    const j = this.journey;
    j.guided = on;
    if (on) for (const l of LIGHTS) j.places[l.id].known = true;
    this.lead();
  }
  /** One step of everything: play, then the camera, the world, sounds and what Oona notices. */
  update(dt, playing) {
    const w = this.world,
      t = this.traveller,
      s = this.skiff,
      j = this.journey;
    this.time += dt;
    if (playing) j.time += dt;
    w.crab.move(dt);
    if (playing && this.freeze <= 0) this.surge.update(dt, this);
    w.omen = this.surge.omen;
    this.rideBell(dt);
    if (playing && this.freeze <= 0) this.act(dt);
    else {
      if (t.riding) s.idle(dt, w.wind, w.sea);
      else {
        t.update(dt, { x: 0, z: 0 }, w.wind, w.sea, null);
        s.idle(dt, w.wind, w.sea);
      }
    }
    if (this.finale?.update(dt)) {
      this.finale = null;
      this.freeze = dt;
    }
    if (this.freeze > 0 && (this.freeze -= dt) <= 0) {
      this.rig.scene = null;
      if (this.after) {
        this.after();
        this.after = null;
      }
    }
    if (this.calling) this.comeAbout(dt);
    this.holdToChart(t.riding ? s : t, dt);
    s.crew = t.riding;
    s.draw(dt, this.time, w.wind, w.sea);
    if (t.riding) {
      t.pos.copy(s.pos);
      t.vel.copy(s.vel);
      t.heading = s.heading;
      s.seat(t.model);
      t.lean = s.lean;
    }
    t.draw(dt, this.time, w.wind, this.aiming);
    const on = t.riding ? s : t;
    this.rig.update(
      dt,
      {
        pos: on.pos,
        heading: on.heading,
        speed: t.riding ? s.speed : Math.hypot(t.vel.x, t.vel.z),
        riding: t.riding,
        carried: this.carried,
        gliding: t.gliding,
        swimming: !t.riding && t.swimming,
        lean: on.lean,
        aiming: this.aiming ? this.glass.fov : 0,
      },
      w.sea,
      this.time,
    );
    t.model.root.visible = !(this.aiming && this.rig.dist < 1.4);
    t.model.scarf.visible = t.model.root.visible;
    w.update(dt, this.time, this.camera.position, this.finale?.focus ?? on.pos, t.riding ? s : null, s.pos);
    w.trails.behind(s, dt, w.wind, w.sea);
    w.trails.roll(s);
    w.litter.stir(on.pos, t.riding ? 1.5 : 0.5);
    const knock = Math.max(0, ...w.loose.knocks.splice(0));
    if (knock) this.sound.knock(knock);
    w.keepsakes.update(this.time, j, w.sea);
    for (const one of w.folk.update(dt, this.time, on.pos, j, w.sea.tide))
      this.hud.banner('Got out with wet boots', one.name, 'Nobody had said the sea was coming.', 3.6);
    for (const e of [...t.events.splice(0), ...s.events.splice(0)]) this.feel(e, on);
    for (const f of w.crab.stomps.splice(0)) {
      const d = Math.hypot(f.x - on.pos.x, f.z - on.pos.z);
      if (d < 130) {
        w.trails.burst(f.x, f.y + 0.4, f.z, 9, 5, 1.6, f.y < w.sea.level ? 1 : 0);
        if (d < 60) {
          this.rig.shake = Math.max(this.rig.shake, 0.5 * (1 - d / 60));
          this.sound.play('stomp');
        }
      }
    }
    for (const f of w.whales.splashes.splice(0)) {
      w.trails.burst(f.x, f.y + 0.5, f.z, Math.round(70 * f.size), 21 * f.size, 1.7 * f.size, 1);
      if (this.camera.position.distanceTo(f) < 260) this.sound.play('whale-splash');
    }
    this.followLights(dt, on.pos);
    const choir = placeById('choir');
    this.sound.update(dt, {
      gust: w.wind.gust(on.pos.x, on.pos.z),
      speed: t.riding ? s.speed : Math.hypot(t.vel.x, t.vel.z),
      riding: t.riding,
      grounded: s.grounded,
      water: s.afloat,
      lit: j.lit,
      night: clock.night > 0.5,
      bells: Math.max(0, 1 - Math.hypot(on.pos.x - choir.x, on.pos.z - choir.z) / 190),
      shore: 1 - Math.min(1, Math.abs(on.pos.y - w.sea.level) / 14),
    });
    if (Math.abs(this.chart.level - w.sea.tide) > 1.6 || (!w.sea.rising && this.chart.level !== w.sea.tide)) this.chart.paint(w.sea.tide, j.step);
    if (playing) {
      this.notice(on.pos);
      this.saveClock += dt;
      if (this.saveClock > 6 && t.grounded && !this.carried) {
        this.saveClock = 0;
        j.save(() => this.extra());
      }
    }
  }

  /** The world stops where the chart does: the last stretch slows whoever is leaving and turns them round. */
  holdToChart({ pos, vel }, dt) {
    let out = false;
    for (const k of ['x', 'z']) {
      const past = Math.abs(pos[k]) - EDGE.soft,
        side = Math.sign(pos[k]);
      if (past <= 0) continue;
      out = true;
      if (vel[k] * side > 0) vel[k] *= Math.max(0, 1 - (past / (EDGE.hard - EDGE.soft)) * dt * 14);
      pos[k] = side * Math.min(Math.abs(pos[k]), EDGE.hard);
    }
    if (out && !this.atEdge) this.hud.hint('The chart ends here. Nobody has sailed further and come back to draw it.', 6);
    this.atEdge = out;
  }

  /** Whoever has not found the sheet yet is told, when the sail has flogged or strained for a while. */
  minding(dt, sailing) {
    const s = this.skiff;
    this.slack = sailing && s.byHand && s.fit < 0.45 ? this.slack + dt : 0;
    if (this.slack < 2.5 || this.trimmed > 1 || this.told > 2) return;
    this.told++;
    this.slack = -25;
    const flogs = s.trim > s.bestTrim(this.world.wind);
    this.hud.hint(
      flogs
        ? 'The sail flogs: haul it in with Z, or the wheel, until it cracks full.'
        : 'The sail is strained flat: let it out with X, or the wheel, until it cracks full.',
      8,
    );
  }
  /** What the player's keys do this step, on foot or at the helm. */
  act(dt) {
    const i = this.input,
      w = this.world,
      t = this.traveller,
      s = this.skiff,
      j = this.journey;
    this.aiming = i.aim || i.down('KeyQ');
    this.rig.look(i.dx, i.dy, this.aiming ? 0.3 : 1);
    // aboard, the wheel is the sheet; with Shift, or on foot, it moves the eye
    const wheel = t.riding && s.byHand && !i.down('ShiftLeft', 'ShiftRight');
    if (i.wheel && !wheel) this.rig.zoom = Math.min(1.9, Math.max(0.6, this.rig.zoom + i.wheel * 0.1));
    const f = i.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']),
      r = i.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    const trim = i.axis(['KeyZ'], ['KeyX']) * SHEET.haul * dt - (wheel ? i.wheel * SHEET.notch : 0);
    if (t.riding) this.minding(dt, f > 0);
    if (t.riding) s.update(dt, { steer: r, sheet: f > 0, trim, brake: f < 0, hop: i.pressed('Space') }, w.wind, w.sea);
    else {
      const c = Math.cos(this.rig.yaw),
        k = Math.sin(this.rig.yaw),
        l = Math.hypot(f, r) || 1;
      t.update(
        dt,
        { x: (c * f - k * r) / l, z: (k * f + c * r) / l, run: i.down('ShiftLeft', 'ShiftRight'), jump: i.pressed('Space'), hold: i.down('Space') },
        w.wind,
        w.sea,
        w.vents.lift(t.pos),
      );
      if (!this.calling) s.idle(dt, w.wind, w.sea);
      this.ringBells();
      if (t.grounded) {
        this.stepClock += Math.hypot(t.vel.x, t.vel.z) * dt;
        if (this.stepClock > 1.15) {
          this.stepClock = 0;
          this.sound.play('step');
          if (t.pos.y - groundHeight(t.pos.x, t.pos.z) < 0.2) w.trails.tread(t.pos.x, t.pos.z, t.heading);
          w.trails.puff(t.pos.x, t.pos.y + 0.1, t.pos.z, 0, 0.5, 0, 0.3, 0.6, 0, 0.3);
        }
      }
    }
    const hand = t.riding ? s.pos : t.pos,
      got = w.lumens.update(dt, this.time, hand, t.riding ? PICKUP.skiff : PICKUP.foot, w.sea);
    if (got) {
      j.lumens += got;
      j.gathered += got;
      this.sound.play('lumen');
      if (j.lumens === j.cost && j.lit < 6) this.hud.hint(this.led ? 'Enough to wake a lamp. Follow the lights.' : 'Oil enough for a lamp.', 5);
    }
    const seen = this.glass.update(dt, this.aiming, this.camera, (id) => j.places[id].known);
    if (seen) {
      j.places[seen.id].known = true;
      this.sound.play('sight');
      this.hud.banner('Sighted', seen.name, 'Marked on the chart.', 2.6);
    }
    if (this.aiming && i.click && this.glass.subject && j.places[this.glass.subject.place.id].known) {
      this.aim(this.glass.subject.place);
      this.sound.play('page');
    }
    if (i.pressed('KeyR') && !t.riding && !this.calling) this.whistle();
    if (this.whistled && (t.grounded || t.swimming)) {
      this.whistled = false;
      if (!t.riding) this.findBerth();
    }
    this.runWorks(dt);
    this.steps.update(dt, this);
    w.wind.settle(dt, j.lit > 0);
    this.talk.update(t.pos);
    const deed = this.talk.on ? null : this.deed();
    this.hud.prompt('E', deed?.text);
    if (deed) this.offer = { deed, until: this.time + 0.2 };
    if (!i.pressed('KeyE')) return;
    if (this.talk.on) this.talk.next();
    // a hand answers what the eye has just read, though she may have slid out of reach meanwhile
    else (deed ?? (this.offer?.until > this.time ? this.offer.deed : null))?.run?.();
    this.offer = null;
  }

  /** What waking the next lamp will cost those who live low. */
  price() {
    const j = this.journey,
      risk = j.atRisk(),
      folk = this.world.folk.unwarned(j, j.nextTide),
      named = risk.filter((r) => j.places[r.id].known).map((r) => r.name),
      rest = risk.length - named.length;
    if (rest) named.push(rest > 1 ? `${rest} things unseen` : 'something unseen');
    return (
      (named.length ? `. The tide will take ${named.length > 3 ? `${risk.length} wonders` : named.join(' and ')}` : '') +
      (folk.length ? `. ${folk.length > 1 ? `${folk.length} people have` : 'Someone has'} not been warned` : '')
    );
  }
  /** The oil goes in; now the lamp's own machine has to be got going. */
  pour(l) {
    this.journey.pour(l.place);
    this.sound.play('found');
    l.lamp.ember = 0.2;
    this.stumped = this.journey.guided ? 26 : 0;
  }
  /** Every oiled lamp's machine runs, wherever she is; the one she is working at may wake. */
  runWorks(dt) {
    const w = this.world,
      j = this.journey,
      t = this.traveller;
    for (const [id, work] of w.works) {
      const { oiled, lit } = j.places[id];
      if (!oiled || lit) continue;
      const was = work.done,
        near = Math.hypot(work.l.place.x - t.pos.x, work.l.place.z - t.pos.z) < 60;
      const woke = work.update(dt, {
        pos: t.pos,
        traveller: t,
        held: this.input.down('KeyE') && !t.riding,
        wind: w.wind,
        sound: this.sound,
        trails: w.trails,
        lit: w.lighthouses.list.filter((o) => j.places[o.place.id].lit).map((o) => new THREE.Vector3(o.place.x, o.top + 2.7, o.place.z)),
      });
      work.l.lamp.ember = 0.2 + work.done * 0.6;
      if (woke) return this.lightLamp(work.l);
      if (!near) continue;
      this.stumped = Math.abs(work.done - was) > 1e-4 && work.done > was ? 0 : this.stumped + dt;
      if (this.stumped > 32) {
        this.stumped = -30;
        this.hud.hint(work.nudge, 9);
      }
    }
  }
  /** Everyone and everything upright that she cannot walk through though it moves: { pos, r, tall }. */
  *company() {
    const { skiff: s, world: w } = this,
      p = this.traveller.pos;
    yield* this.people(p);
    yield { ...at(w.works.get('far').cage.getWorldPosition(n)), y: n.y - 0.8, r: 0.7, tall: 1.9 };
    for (const k of w.keepsakes.list) if (k.group.visible && Math.abs(k.pos.x - p.x) < 4) yield { ...at(k.pos), r: 0.45, tall: 0.9 };
    for (const along of [-1.5, 0, 1.5])
      yield { x: s.pos.x + Math.cos(s.heading) * along, y: s.pos.y, z: s.pos.z + Math.sin(s.heading) * along, r: 0.75, tall: 1.2 };
  }
  /** Everybody within a few metres of p. */
  *people(p) {
    const { keepsakes, folk } = this.world;
    for (const [root, r] of [[keepsakes.bask, 0.5], ...folk.list.map((one) => [one.root, 0.35])])
      if (Math.abs(root.position.x - p.x) < 4) yield { ...at(root.position), r, tall: 1.75 };
  }
  /** The one thing E would do right here. */
  deed() {
    const w = this.world,
      t = this.traveller,
      s = this.skiff,
      j = this.journey,
      p = t.pos;
    const box = !t.riding && w.keepsakes.list.find((k) => k.group.visible && k.pos.distanceTo(p) < 3.4);
    if (box)
      return box.place.deep && j.laden
        ? { text: 'The skiff carries one thing from the deep to a tide, and she has it' }
        : { text: box.place.deep ? 'Take it: the only thing from the deep until the next lamp' : 'Open the box', run: () => this.openBox(box.place) }; // first, or a passing crab would take the key
    const crab = Math.hypot(w.crab.pos.x - p.x, w.crab.pos.z - p.z) < 26 && !j.crabMet;
    if (crab) return { text: "Ring Old Tenement's bell", run: () => this.ringCrab() };
    if (t.riding) return s.speed < 9 ? { text: 'Step off', run: () => this.stepOff() } : null;
    for (const l of w.lighthouses.list) {
      if (Math.hypot(l.place.x - p.x, l.place.z - p.z) > l.R + 5 || Math.abs(p.y - l.top) > 2.4 || j.places[l.place.id].lit) continue;
      if (l.place === HOME && j.lit < 6) return { text: `The Mother Lamp waits for ${6 - j.lit} more` };
      if (j.places[l.place.id].oiled) break;
      if (!j.canPour(l.place)) return { text: `${l.place.name} needs ${j.cost - j.lumens} more lumens` };
      return l.place === HOME
        ? { text: `Wake the Mother Lamp with ${j.cost} lumens${this.price()}`, run: () => (j.pour(HOME), this.lightLamp(l)) }
        : { text: `Pour ${j.cost} lumens into ${l.place.name}${this.price()}`, run: () => this.pour(l) };
    }
    for (const [id, work] of w.works) {
      const does = j.places[id].oiled && !j.places[id].lit && Math.abs(p.y - work.l.top) < 3 && work.deed(p);
      if (does) return does;
    }
    const one = this.listener(p),
      boat = Math.hypot(s.pos.x - p.x, s.pos.z - p.z);
    if (one && !(boat < 6.5 && (!one.warns || boat < one.pos.distanceTo(p))))
      return { text: `${one.warns ? 'Warn' : 'Talk to'} ${one.name}`, run: () => this.speak(one) };
    if (this.alongside()) return { text: 'Board the skiff', run: () => this.board() };
    return null;
  }
  /** Step into the skiff. */
  board() {
    const t = this.traveller;
    this.calling = null;
    t.riding = true;
    t.gliding = false;
    this.rig.idle = 5;
    this.sound.play('cloak');
    this.journey.boarded = true;
    this.skiff.adrift = false;
    this.hud.hintFor = 0;
  }
  /** Step out beside the skiff, or drop into the water next to it. */
  stepOff() {
    const t = this.traveller,
      s = this.skiff;
    t.riding = false;
    // over whichever side is open: port, starboard, the stern, the bow
    const side = [Math.PI / 2, -Math.PI / 2, Math.PI, 0].map((a) => s.heading + a).find((a) => t.clear(s.pos, a, 2.4)) ?? s.heading + Math.PI / 2;
    t.place(s.pos.x + Math.cos(side) * 2.4, s.pos.z + Math.sin(side) * 2.4, s.heading);
    if (s.afloat) t.pos.y = this.world.sea.level - 1.2;
    t.pos.y = Math.min(t.pos.y, s.pos.y + 1.5);
    t.vel.copy(s.vel).multiplyScalar(0.4);
    this.aim(this.target); // lay the lights again from where her feet are
  }
  /** Whoever is near enough to talk to and has something new to say: { id, name, trade, pos, says, warns }. */
  listener(p) {
    const j = this.journey,
      { bask } = this.world.keepsakes,
      one = this.world.folk.near(p);
    if (bask.position.distanceTo(p) < 4 && this.talk.fresh('bask')) {
      const says = j.done ? 'Listen to that. Eleven years, and it still knows the tune.' : BASK[j.said.bask ?? 0];
      if (says) return { id: 'bask', name: 'Aunt Bask', trade: 'Keeper of Lantern Head', pos: bask.position, says };
    }
    if (!one || !this.talk.fresh(one.id)) return null;
    const warns = !j.folk[one.id],
      says = warns
        ? `${one.warned} ${one.points}`
        : one.away
          ? ['Go on, I am packing.'][j.said[one.id] ?? 0]
          : one.home[j.said[`${one.id} at home`] ?? 0];
    return says ? { id: one.id, name: one.name, trade: one.trade, pos: one.root.position, says, warns, one } : null;
  }
  /** Hear them out. The first word to someone on the sea floor is the warning: they pay in lamp oil and a mark on the chart. */
  speak({ warns, one, says, ...who }) {
    const j = this.journey;
    if (warns) {
      this.sound.play('found');
      j.folk[one.id] = 'warned';
      j.lumens++;
      j.gathered++;
      j.places[one.shows].known = true;
      j.places[one.lamp].known = true;
    } else {
      const k = one && !one.away ? `${who.id} at home` : who.id;
      j.said[k] = (j.said[k] ?? 0) + 1;
      if (who.id === 'bask' && says.startsWith('Old Marrow')) j.places.marrow.known = true;
    }
    j.save();
    this.talk.begin(who, pagesOf(says), warns ? `One lumen, and two marks on your chart. Warned ${j.warned} of 6` : '');
  }
  /** Esc: end the conversation, or put away a letter. Returns whether there was one. */
  putAway() {
    if (!this.talk.on) return this.hud.dismiss();
    this.talk.end();
    return true;
  }
  /** Take the keepsake a wonder has been holding. */
  openBox(place) {
    this.journey.keep(place);
    this.useGifts();
    this.sound.play('keep');
    this.hud.letter(place.name, place.keep, place.tale, `Keepsake ${this.journey.kept} of 11`);
  }
  /** Old Tenement's bell: a keepsake, and a wonder scratched on the chart. */
  ringCrab() {
    const j = this.journey;
    j.crabMet = true;
    const far = WONDERS.filter((w) => !j.places[w.id].known);
    let tip = 'It has nothing left to tell you, but it seems pleased you asked.';
    if (far.length) {
      const p = this.traveller.pos,
        w = far.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
      j.places[w.id].known = true;
      tip = `A claw as long as your boat scratches a cross on your chart: ${w.name}.`;
    }
    this.sound.play('keep');
    this.sound.bell(330, 0.2);
    this.hud.letter(
      'Old Tenement',
      'A Spare Door Knob',
      `A window opens, a knob drops into your lap, the window shuts. ${tip}`,
      `Keepsake ${j.kept} of 11`,
    );
    j.save();
  }
  /** Moves the course's lights along. Once a lamp burns they answer a skiff that runs over them: each one sings and winds up the mast, together they fill the sail, and a full garland turns into a lumen. */
  followLights(dt, pos) {
    const { route, skiff: s, journey: j } = this,
      { trails, sea } = this.world,
      was = route.run;
    if (!this.carried) route.update(pos, sea);
    const run = j.lit && this.traveller.riding && !this.carried ? route.run : 0;
    const near = run / SONG.run;
    route.garland(s.pos, this.time, dt, !run ? 0 : j.shaken < SONG.gives && !j.done ? near % 1 : 1);
    s.song += (Math.min(1, near) - s.song) * Math.min(1, dt * 1.5);
    if (run <= was) return;
    const p = route.points[route.passed];
    this.sound.light(run);
    trails.burst(p.x, Math.max(groundHeight(p.x, p.z), sea.level) + 1.5, p.z, 3, 3, 0.35, 1);
    if (Math.floor(near) === Math.floor(was / SONG.run) || j.shaken >= SONG.gives || j.done) return;
    j.shaken++;
    j.lumens++;
    j.gathered++;
    this.sound.play('lumen');
    trails.burst(s.pos.x, s.pos.y + 2, s.pos.z, 16, 6, 0.6, 1);
    this.hud.hint(
      j.lumens === j.cost
        ? 'A full garland, and one more lumen: enough to wake a lamp.'
        : j.shaken < SONG.gives
          ? 'A full garland turns into a lumen. Keep running: there is one more.'
          : 'The lights have given all their oil until another lamp burns.',
      5,
    );
  }
  /** The bell that has let go of the stair: whoever stands on it goes where it goes, and once left alone it drifts back. */
  rideBell(dt) {
    const { bells, sea } = this.world,
      t = this.traveller,
      f = bells.ferry,
      on = f && !t.riding && t.grounded && Math.abs(t.pos.y - bells.deck(t.pos.x, t.pos.z)) < 0.7,
      note = f ? Math.floor(f.t * 6.99) : 0;
    bells.update(dt, this.time, sea);
    this.carried = !!on && f === bells.ferry && f.t < 1 && !f.back;
    if (!f || f !== bells.ferry) return;
    const p = bells.list[f.i].pos;
    if (on) {
      t.pos.add(bells.drift);
      if (this.carried && Math.floor(f.t * 6.99) > note) this.sound.moonBell(note + 1); // the scale once more, a note for every seventh of the way
      if (this.carried) t.heading = wrapAngle(t.heading + wrapAngle(Math.atan2(f.to.z - p.z, f.to.x - p.x) - t.heading) * Math.min(1, dt * 1.2));
    } else if (Math.hypot(p.x - t.pos.x, p.z - t.pos.z) > 45) f.back = true;
  }
  /** On the moon bells: each one throws her on to the next, and all seven without touching down make a peal. */
  ringBells() {
    const { bells, trails, sea } = this.world,
      t = this.traveller,
      j = this.journey;
    if (t.grounded || t.swimming) bells.rung.clear();
    const had = bells.rung.size,
      hit = bells.touch(t);
    if (!hit) return;
    t.toss(hit.throwUp);
    this.sound.moonBell(hit.i);
    this.rig.shake = Math.max(this.rig.shake, 0.2);
    trails.burst(t.pos.x, t.pos.y + 0.3, t.pos.z, 8, 4, 0.5, 1);
    const rung = bells.rung.size;
    if (rung === had) return;
    if (rung < BELLS) {
      this.hud.hint(
        rung === 1
          ? 'Steer for the next bell before you come down. Space opens the wing.'
          : `${rung} of ${BELLS} bells, and not one foot on the ground.`,
        4,
      );
      return;
    }
    const first = !j.peals.includes(j.step),
      aim = this.target?.kind === 'light' && !j.places[this.target.id].lit ? this.target : j.nextLamp(t.pos),
      to = aim === HOME ? 'home' : `to ${aim.name}`;
    bells.carry(
      hit.i,
      this.world.lighthouses.list.find((l) => l.place === aim),
    );
    t.vel.set(0, 0, 0); // the last one holds her
    t.pos.y = bells.deck(t.pos.x, t.pos.z);
    this.sound.play('peal');
    if (first) {
      j.peals.push(j.step);
      j.lumens += 3;
      j.gathered += 3;
    }
    this.hud.banner(
      'Seven of seven',
      'A whole peal',
      `${first ? 'Three lumens shaken loose' : 'They have not forgotten you'}, and the last bell has let go of the shore.`,
      4.6,
    );
    this.hud.hint(`It is carrying you ${to}. Stay on and look around, or run off the edge and hold Space to glide.`, 9);
    j.save();
  }
  /** The heart of the game: a lamp wakes, the sea climbs a step, and low places go under. */
  lightLamp(l) {
    const j = this.journey,
      w = this.world;
    j.light(l.place);
    l.lamp.light();
    this.sound.play('lamp');
    const home = l.place === HOME,
      step = j.step;
    this.hud.prompt();
    w.sea.setStep(step);
    if (home) {
      this.finale = new Homecoming(this, l.top);
      this.freeze = Infinity; // until the finale says so
    } else {
      this.freeze = 7.5;
      this.rig.scene = orbitShot(l.place.x, l.top + 1, l.place.z, 34, 9, this.rig.yaw + Math.PI, 58);
      this.hud.banner(
        `${j.lit} of 6 lamps burn`,
        l.place.name,
        `The sea climbs ${Math.round(TIDES[step] - TIDES[step - 1])} metres. Low ground is going under.`,
        5.4,
      );
    }
    this.after = () => {
      if (home) {
        this.rig.scene = orbitShot(l.place.x, l.top + 4, l.place.z, 130, 40, 1.15, 56);
        w.folk.waving = false;
        this.hud.quiet();
        this.hud.ledger(j, this.traveller, this.skiff, lastWord(j), () => {
          this.rig.scene = null;
          this.input.grab();
        });
        this.input.release();
        this.route.plot(this.traveller.pos, null, w.sea);
        this.target = null;
        return;
      }
      this.lead();
      const shore = bearing(this.traveller.pos, w.bells.shore);
      this.hud.hint(
        j.lit === 6
          ? `Every lamp is awake. Go home.${j.bellsMet ? ` The moon bells would take you: they are ${shore}.` : ''}`
          : j.lit === 1
            ? 'Jump the railing and hold Space to glide down.'
            : j.bellsMet
              ? `The moon bells have followed the shore: ${shore}. Ring all seven, and the last will carry you to a dark lamp.`
              : `Seven lights crossed the sky just now, and came down ${shore}, where the sea ends.`,
        9,
      );
    };
  }
  /** Is the skiff near enough to step aboard? If not, a whistle brings it. */
  alongside() {
    const a = this.skiff.pos,
      b = this.traveller.pos;
    return Math.hypot(a.x - b.x, a.z - b.z) < 6.5 && Math.abs(a.y - b.y) < 3.5;
  }
  /** Call the skiff. Whistled for in the air, it waits to see where she lands. */
  whistle() {
    const t = this.traveller,
      s = this.skiff;
    if (this.alongside()) return;
    this.sound.play('whistle');
    if (s.adrift) return this.hud.hint('No answer. The skiff is adrift, and will have to be fetched.', 5);
    this.whistled = true;
  }
  /** It sails round whatever stands between them to the nearest place it can lie, its bow already on the course and never dead into the wind. */
  findBerth() {
    const { traveller: t, skiff: s, rig, world: w } = this,
      wind = w.wind.angle,
      course = this.route.heading(t.pos) ?? rig.yaw,
      off = wrapAngle(course - wind),
      company = [...w.folk.list.map((o) => ({ ...at(o.root.position), r: 0.35 })), ...w.keepsakes.list.map((k) => ({ ...at(k.pos), r: 0.45 }))],
      search = new Homing(at(t.pos), company, { ...at(this.camera.position), yaw: rig.yaw }, w.sea).plan(s.pos);
    this.calling = { search, points: null, next: 1, speed: 4, wait: 0, bow: Math.abs(off) > 2.1 ? wind + Math.sign(off) * 2.1 : course };
  }
  /** The skiff on its way to the whistle. */
  comeAbout(dt) {
    const c = this.calling,
      { skiff: s, traveller: t } = this,
      { sea, loose } = this.world;
    if (!c.points) {
      const { done, value: way } = c.search.next();
      if (!done) return s.idle(dt, this.world.wind, sea);
      if (!way) {
        this.calling = null;
        return this.hud.hint('No way through to here for the skiff.', 4);
      }
      c.points = way.points;
      const [from, first] = way.points;
      if (way.moved) s.place(from.x, from.z, Math.atan2(first.z - from.z, first.x - from.x));
    }
    const to = c.points[c.next];
    if (to) {
      let left = 0;
      for (let k = c.next, a = s.pos; k < c.points.length; a = c.points[k++]) left += Math.hypot(c.points[k].x - a.x, c.points[k].z - a.z);
      const dx = to.x - s.pos.x,
        dz = to.z - s.pos.z,
        d = Math.hypot(dx, dz) || 1e-3,
        hers = Math.hypot(t.pos.x - s.pos.x, t.pos.z - s.pos.z),
        blocked = hers < 3.1 && (t.pos.x - s.pos.x) * dx + (t.pos.z - s.pos.z) * dz > 0 && Math.abs(t.pos.y - s.pos.y) < 3;
      // she has walked into its way: it holds off, and in the end it stays there
      if (blocked && (c.wait += dt) > 1.5) c.next = c.points.length;
      c.speed = blocked ? 0 : Math.min(c.speed + 22 * dt, Math.max(this.journey.gifts.has('whistle') ? 55 : 36, left / 4), 2 + Math.sqrt(26 * left));
      const go = Math.min(d, c.speed * dt);
      if (go === d) c.next++;
      s.heading = wrapAngle(s.heading + wrapAngle(Math.atan2(dz, dx) - s.heading) * (1 - Math.exp(-7 * dt)));
      s.pos.x += (dx / d) * go;
      s.pos.z += (dz / d) * go;
      loose.shove(s, 1.5, s.pos.y, s.pos.y + 2, 4, { x: 0, z: 0 });
    } else {
      // alongside: it swings its bow on to the course
      const turn = wrapAngle(c.bow - s.heading);
      s.heading = wrapAngle(s.heading + turn * (1 - Math.exp(-4 * dt)));
      c.speed = 0;
      if (Math.abs(turn) < 0.05) {
        this.calling = null;
        const off = Math.hypot(t.pos.x - s.pos.x, t.pos.z - s.pos.z),
          up = s.pos.y - t.pos.y;
        if (off > 11 || Math.abs(up) >= 3.5)
          this.hud.hint(
            `The skiff can come no nearer. It lies ${off < 30 && Math.abs(up) >= 3.5 ? `just ${up > 0 ? 'above' : 'below'} you` : bearing(t.pos, s.pos)}.`,
            5,
          );
      }
    }
    s.pos.y = Math.max(floorAt(s.pos.x, s.pos.z, groundHeight(s.pos.x, s.pos.z), 0.9), sea.surface(s.pos.x, s.pos.z) - 0.42);
    s.vel.set(0, 0, 0);
    s.speed = c.speed;
  }

  /** Discovery, drowning wonders, and what the eye uncovers on the chart. */
  notice(p) {
    const j = this.journey,
      high = Math.max(0, p.y - groundHeight(p.x, p.z));
    this.chart.see(p.x, p.z, 165 + high * 6.5);
    for (const w of [...WONDERS, ...LIGHTS]) {
      const st = j.places[w.id];
      if (!st.found && Math.hypot(w.x - p.x, w.z - p.z) < (w.reach ?? 52)) {
        st.found = true;
        st.known = true;
        if (w.kind === 'wonder') {
          this.sound.play('found');
          this.hud.banner(
            w.deep ? 'Found, in the deep' : 'Found',
            w.name,
            st.lost ? 'It lies under the keel now, lights still on.' : 'Something here is humming.',
            3.6,
          );
        }
      }
    }
    const { foot } = this.world.bells;
    if (!j.bellsMet && !this.world.sea.rising && Math.hypot(foot.x - p.x, foot.z - p.z) < 75) {
      j.bellsMet = true;
      this.sound.play('found');
      this.hud.banner(
        'Found, for now',
        'The Moon Bells',
        `${j.step ? 'They live where the tide ends' : 'Seven of them, dozing on the dry floor'}. Ring them all, and the last one carries you.`,
        4,
      );
    }
    const gone = j.drown(this.world.sea.tide);
    if (!gone.length) return;
    this.sound.play('lost');
    this.hud.banner(
      'The tide has taken',
      gone.length > 2 ? `${gone.length} wonders` : gone.map((w) => w.name).join(' and '),
      gone.length > 1 ? "What they were keeping is the sea's again." : `${gone[0].keep} is the sea's again.`,
      4,
    );
  }
  /** Turn a bump, a splash or a landing into dust, shake and sound. */
  feel(e, on) {
    const p = on.pos;
    this.sound.play(e);
    if (e === 'full') {
      this.trimmed++;
      this.hud.gleam();
    }
    if (e === 'land' || e === 'bump') {
      this.rig.shake = Math.max(this.rig.shake, e === 'bump' ? 1 : 0.35);
      this.world.trails.burst(p.x, p.y + 0.2, p.z, on === this.skiff ? 14 : 5, on === this.skiff ? 5 : 2, on === this.skiff ? 1.1 : 0.4, 0);
    }
    if (e === 'brush' || e === 'bump') this.world.flora.knock(p.x, p.z, e === 'bump' ? 1 : 0.5);
    if (e === 'splash') this.world.trails.burst(p.x, p.y + 0.6, p.z, 26, 7, 0.9, 1);
  }
}
