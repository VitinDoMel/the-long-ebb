// Breathing vents: columns of warm air and spun sand. Open the cloak inside one and it lifts you above the whole map.
import * as THREE from 'three';
import { VENTS } from '../places.js';
import { groundHeight } from './terrain.js';
import { air } from './atmosphere.js';
import { addPost } from '../play/solids.js';
import { Forge } from '../kit/forge.js';

const RADIUS = 9,
  TALL = 85;

export class Vents {
  constructor(scene) {
    this.list = VENTS.map(([x, z]) => ({ x, z, y: groundHeight(x, z) }));
    const f = new Forge(140);
    f.shade = 0.08;
    for (let i = 0; i < 14; i++) {
      const a = i * 0.449,
        r = 4.6 + f.random();
      f.tube(i % 2 ? '#8f5566' : '#c98474', Math.cos(a) * r, -1, Math.sin(a) * r, 1.4, 0.7, 2 + f.random() * 1.6, 6, 0, i);
    }
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: air,
      vertexShader:
        'varying vec2 vUv; varying vec3 vW; uniform float uTime; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); w.x+=sin(uTime*.7+uv.y*5.)*uv.y*2.6; w.z+=cos(uTime*.6+uv.y*4.)*uv.y*2.6; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader:
        'uniform float uTime; uniform vec3 uHorizon; varying vec2 vUv; varying vec3 vW; void main(){ float s=sin((vUv.x*4.+vUv.y*3.-uTime*.35)*6.283); float t=sin((vUv.x*9.-vUv.y*7.+uTime*.6)*6.283); float a=smoothstep(.2,1.,s)*.5+smoothstep(.6,1.,t)*.3; a*=smoothstep(0.,.05,vUv.y)*pow(clamp(1.-vUv.y,0.,1.),1.2)*.55; a*=smoothstep(4.,16.,distance(vW,cameraPosition)); gl_FragColor=vec4(mix(uHorizon,vec3(1.,.9,.72),.5),a); }',
    });
    const column = new THREE.CylinderGeometry(RADIUS * 0.95, RADIUS * 0.5, TALL, 28, 24, true).translate(0, TALL / 2, 0);
    for (const v of this.list) {
      const g = f.group();
      g.position.set(v.x, v.y, v.z);
      scene.add(g);
      const m = new THREE.Mesh(column, material);
      m.position.set(v.x, v.y, v.z);
      m.renderOrder = 6;
      scene.add(m);
      for (let i = 0; i < 14; i += 2) addPost(v.x + Math.cos(i * 0.449) * 5, v.z + Math.sin(i * 0.449) * 5, 0.45, v.y - 2, v.y + 0.6); // low and slim: a rim to step through, not a fence
    }
  }
  /** For an open cloak at a point: how hard the air lifts (0..1) and the way back to the middle of the column. */
  lift(p) {
    for (const v of this.list) {
      const d = Math.hypot(p.x - v.x, p.z - v.z),
        h = p.y - v.y;
      if (d < RADIUS && h < TALL) return { power: (1 - (d / RADIUS) * 0.4) * Math.min(1, (TALL - h) / 14), x: v.x - p.x, z: v.z - p.z };
    }
    return null;
  }
}
