// The keepsakes themselves: one small brass-bound box at each wonder, humming until someone opens it. And Aunt Bask, who waits.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { WONDERS, HOME } from '../places.js';
import { groundHeight } from '../world/terrain.js';

export class Keepsakes {
  constructor(scene) {
    const f = new Forge(150);
    f.box('#8a5a34', 0, 0.3, 0, 0.95, 0.6, 0.62).at(0, 0.6, 0, 0, 0, Math.PI / 2, () => f.tube('#9a6a48', 0, -0.475, 0, 0.31, 0.31, 0.95, 10));
    for (const x of [-0.32, 0.32]) f.box('#d9a441', x, 0.45, 0, 0.09, 0.95, 0.67);
    f.box('#d9a441', 0, 0.58, -0.34, 0.2, 0.24, 0.06);
    f.on('glow', () => f.ring('#ffd27a', 0, 1.7, 0, 0.42, 0.05, 0, 0, 0, 6.283, 16).ball('#fff1c0', 0, 1.7, 0, 0.17, 0.24, 0.17, 1));
    this.list = WONDERS.map((place) => {
      const g = f.group(),
        x = place.x + place.spot[0],
        z = place.z + place.spot[1],
        y = groundHeight(place.x, place.z) + (place.up ?? groundHeight(x, z) - groundHeight(place.x, place.z));
      g.position.set(x, y, z);
      g.rotation.y = place.x;
      scene.add(g);
      return { place, group: g, pos: new THREE.Vector3(x, y, z) };
    });
    const b = new Forge(151);
    b.shade = 0.035;
    b.at(0, 0, 0, 0, 0, 0, () => {
      b.box('#9a6a48', 0, 0.5, 0.15, 1.2, 0.1, 0.6).box('#9a6a48', -0.5, 0.25, 0.15, 0.1, 0.5, 0.5).box('#9a6a48', 0.5, 0.25, 0.15, 0.1, 0.5, 0.5);
      b.tube('#8a2f5c', 0, 0.5, 0.1, 0.36, 0.22, 0.75, 9)
        .tube('#8a2f5c', 0, 0.5, -0.1, 0.3, 0.3, 0.16, 8)
        .beam('#6b3b33', [-0.13, 0.55, -0.35], [-0.13, 0.05, -0.45], 0.08)
        .beam('#6b3b33', [0.13, 0.55, -0.35], [0.13, 0.05, -0.45], 0.08);
      b.ball('#8d5a44', 0, 1.42, 0.02, 0.17, 0.19, 0.17, 2).ball('#efe6d8', 0, 1.5, 0.08, 0.2, 0.18, 0.19, 1).ball('#efe6d8', 0, 1.66, 0.16, 0.1);
      b.beam('#8a2f5c', [0.24, 1.15, 0], [0.3, 0.8, -0.35], 0.075).beam('#6a4a4e', [0.32, 0, -0.45], [0.3, 1.25, -0.38], 0.035);
    });
    this.bask = b.group();
    this.bask.position.set(HOME.x + 8, groundHeight(HOME.x + 8, HOME.z - 34), HOME.z - 34);
    this.bask.rotation.y = 0.5;
    scene.add(this.bask);
  }
  update(time, journey, sea) {
    for (const k of this.list) {
      const s = journey.places[k.place.id];
      k.group.visible = !s.kept && !s.lost;
      const glow = k.group.children[k.group.children.length - 1];
      glow.position.y = Math.sin(time * 1.8) * 0.12;
      glow.rotation.y = time;
    }
  }
}
