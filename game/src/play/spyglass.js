// The spyglass: hold it up, find a shape on the horizon, and once it is sighted its place goes on the chart.
import * as THREE from 'three';
import { PLACES } from '../places.js';
import { groundHeight, sightLine } from '../world/terrain.js';

const dir = new THREE.Vector3(),
  to = new THREE.Vector3();

export class Spyglass {
  constructor() {
    this.held = 0;
    this.subject = null;
    this.focus = 0;
    this.power = 1;
  }
  get fov() {
    return 15 / this.power;
  }
  /** Returns a place on the frame it is newly sighted. */
  update(dt, aiming, camera, known) {
    if (!aiming) {
      this.subject = null;
      this.focus = 0;
      return null;
    }
    camera.getWorldDirection(dir);
    let best = null,
      tight = 0.045;
    for (const p of PLACES) {
      const tall = p.kind === 'light' ? p.tall * 0.6 : 13;
      to.set(p.x, groundHeight(p.x, p.z) + tall, p.z).sub(camera.position);
      const far = to.length();
      if (far > 1500 * this.power) continue;
      const off = to.normalize().angleTo(dir),
        size = Math.min(0.12, 26 / far);
      if (off < Math.max(tight, size) && sightLine(camera.position, { x: p.x, y: groundHeight(p.x, p.z) + tall, z: p.z }) === 1) {
        best = { place: p, far };
        tight = off;
      }
    }
    if (best?.place !== this.subject?.place) this.focus = 0;
    this.subject = best;
    if (!best) return null;
    const was = this.focus;
    this.focus = Math.min(1, this.focus + dt / 0.7);
    return was < 1 && this.focus === 1 && !known(best.place.id) ? best.place : null;
  }
}
