// Puts the whole world together, in the order it has to exist: floor, wonders, lamps, growth, sea, weather, creatures.
import * as THREE from 'three';
import { buildWorks } from '../landmarks/works.js';
import { Sea } from './sea.js';
import { OldTenement } from '../characters/old-tenement.js';
import { Wayfarers } from '../characters/wayfarers.js';
import { MoonBells } from '../characters/moon-bells.js';
import { Whales } from '../characters/whales.js';
import { Lumens } from '../play/lumens.js';
import { Vents } from './vents.js';
import { Keepsakes } from '../play/keepsakes.js';
import { SkyRays } from '../characters/sky-rays.js';
import { Wind } from './wind.js';
import { Lighthouses } from '../landmarks/lighthouses.js';
import { raiseWonders } from '../landmarks/wonders.js';
import { raiseLanternHead } from '../landmarks/lantern-head.js';
import { layFloor } from './terrain.js';
import { GroundMesh } from './ground-mesh.js';
import { Flora } from './flora.js';
import { Loose } from '../play/loose.js';
import { layCargo } from './cargo.js';
import { TideLitter } from './tide-litter.js';
import { Trails } from './trails.js';
import { Puddles } from './puddles.js';
import { turnSky, air } from './atmosphere.js';
import { makeSky } from './sky.js';

const OMEN = new THREE.Color('#a4561f');

export class World {
  constructor() {
    this.scene = new THREE.Scene();
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x998877, 1.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.35;
    Object.assign(this.sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 620 });
    this.omen = 0; // 0..1, how much the sky says that a surge is coming
    this.hearth = 0; // least light the lantern gives, whatever the hour
    this.reach = 1; // how far detail is drawn: slow machines lower it
    this.lantern = new THREE.PointLight(0xffb866, 0, 26, 1.4); // Oona's own light, brighter as the day goes
    this.scene.add(this.sun, this.sun.target, this.hemi, this.lantern);
  }
  /** Yields [progress, what is happening] for the loading screen. */
  *build() {
    const s = this.scene;
    for (const t of layFloor()) yield [t * 0.34, 'Letting the water out'];
    this.ground = new GroundMesh(s);
    for (const t of this.ground.build()) yield [0.34 + t * 0.32, 'Raking the sand'];
    for (const t of raiseWonders(s)) yield [0.66 + t * 0.12, 'Running ships aground'];
    this.lighthouses = new Lighthouses(s);
    raiseLanternHead(s);
    yield [0.8, 'Putting out the lamps'];
    const sand = s.children.length;
    this.loose = new Loose();
    this.litter = new TideLitter(s, this.loose);
    layCargo(s, this.loose);
    this.works = buildWorks(this.lighthouses, this.loose);
    this.flora = new Flora(s);
    for (const t of this.flora.plant(this.loose)) yield [0.8 + t * 0.12, 'Drying the coral'];
    const growth = s.children.slice(sand);
    this.sky = makeSky(s);
    this.puddles = new Puddles(s, [this.ground.group, ...growth]);
    this.sea = new Sea(s);
    this.wind = new Wind(s);
    this.vents = new Vents(s);
    yield [0.94, 'Waking the wind'];
    this.rays = new SkyRays(s);
    this.whales = new Whales(s);
    this.bells = new MoonBells(s);
    this.crab = new OldTenement(s);
    this.lumens = new Lumens(s);
    this.keepsakes = new Keepsakes(s);
    this.folk = new Wayfarers(s);
    this.trails = new Trails(s);
    yield [1, 'Setting out'];
  }
  /** focus: what the camera follows. skiff: the one being sailed, or null. boat: where the skiff lies, sailed or not. */
  update(dt, time, eye, focus, skiff, boat, clockRate = 1) {
    air.uTime.value = time;
    turnSky(dt * clockRate, this.sun, this.hemi);
    // before a surge the light goes the colour of old brass
    for (const [u, k] of [
      [air.uBand, 0.75],
      [air.uHorizon, 0.55],
      [air.uZenith, 0.6],
    ])
      u.value.lerp(OMEN, k * this.omen);
    const d = air.uSunDir.value,
      snap = (240 / 4096) * 8;
    const fx = Math.round(focus.x / snap) * snap,
      fz = Math.round(focus.z / snap) * snap;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx + d.x * 300, focus.y + Math.max(d.y, 0.16) * 300, fz + d.z * 300);
    this.lantern.position.set(focus.x + (eye.x - focus.x) * 0.3, focus.y + 2.8, focus.z + (eye.z - focus.z) * 0.3);
    this.lantern.intensity = Math.max(air.uNight.value * 9, this.hearth);
    this.ground.update(eye, this.reach);
    this.flora.update(eye, this.reach);
    this.flora.wade(dt, focus, boat);
    this.litter.update(eye, this.reach);
    this.sea.update(dt, eye);
    this.loose.update(dt, this.sea);
    this.puddles.update(eye, this.sea.level);
    this.wind.update(dt, eye);
    this.lighthouses.update(dt, time);
    this.rays.update(dt, focus, skiff, this.sea);
    this.whales.update(dt, this.sea.level, skiff);
    this.trails.update(dt);
  }
}
