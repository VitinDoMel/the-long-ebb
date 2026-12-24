// The six dark lighthouses and the Mother Lamp: six silhouettes, one winding stair, one lamp to wake.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { LIGHTS, HOME } from '../places.js';
import { addPost, addStair, addDeck, addBlock } from '../play/solids.js';
import { addShape } from '../play/shapes.js';
import { groundHeight } from '../world/terrain.js';
import { wrapAngle } from '../kit/random.js';
import { air } from '../world/atmosphere.js';

const TAU = Math.PI * 2,
  PITCH = 6.4,
  STAIR = 2.3;
const CREAM = '#f6ead2',
  STONE = '#cbb59c',
  IRON = '#2c3350',
  BRASS = '#d9a441',
  ROOF = '#3a2f55';

function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...air, uOn: { value: 0 } },
    vertexShader:
      'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(m.xyz); gl_Position=projectionMatrix*m; }',
    fragmentShader:
      'uniform float uOn,uNight; varying vec2 vUv; varying vec3 vN,vV; void main(){ float rim=pow(abs(dot(vN,vV)),1.6); float a=pow(clamp(1.-vUv.y,0.,1.),1.7)*rim*uOn*(0.5+uNight*0.2); gl_FragColor=vec4(vec3(1.,.84,.5),a); }',
  });
}

function towerBody(f, light, R, H, gate) {
  const ink = '#' + light.ink.toString(16).padStart(6, '0');
  const bands = Math.round(H / 5.2);
  if (light.style === 1) {
    // leans on a jaw of whale bone
    f.tube(CREAM, 0, 0, 0, R, R * 0.86, H, 14);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      f.limb(
        '#efe3cc',
        [
          [Math.cos(a) * (R + 9), 0, Math.sin(a) * (R + 9)],
          [Math.cos(a) * (R + 7.4), 6, Math.sin(a) * (R + 7.4)],
          [Math.cos(a) * (R + 3.4), 12, Math.sin(a) * (R + 3.4)],
        ],
        [0.9, 0.7, 0.25],
      );
    }
    for (let i = 0; i < bands; i += 3) f.tube(ink, 0, (i + 0.5) * (H / bands), 0, R * 1.02, R * 1.0, H / bands, 14);
  } else if (light.style === 2) {
    // a hut on stilts of iron, hooped together clear of the stair
    const hoop = R + STAIR + 0.6;
    f.tube(ink, 0, 0, 0, R, R * 0.92, H, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      f.beam(IRON, [Math.cos(a) * 15, 0, Math.sin(a) * 15], [Math.cos(a) * hoop, H * 0.72, Math.sin(a) * hoop], 0.55, 0.4, 5);
    }
    for (let k = 1; k < 5; k++) f.ring(IRON, 0, H * 0.72 * (k / 4), 0, 15 - (15 - hoop) * (k / 4), 0.22, Math.PI / 2, 0, 0, TAU, 8);
    for (let k = 0; k < bands; k += 2) f.tube(CREAM, 0, k * (H / bands) + 1.5, 0, R * 1.02, R * 1.02, 1.3, 8);
  } else if (light.style === 3) {
    // a tooth of rock the tower was carved out of, with the offcuts left standing round it
    const rock = ['#8f5f63', '#a56f68', '#7d5060'],
      cut = Math.ceil(bands * 0.4);
    for (let k = 0; k < bands; k++) f.tube(k < cut ? rock[k % 3] : k % 2 ? CREAM : ink, 0, k * (H / bands), 0, R, R, H / bands, k < cut ? 7 : 12);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.35,
        d = R + 10.5 + f.random() * 4.5,
        h = 5 + f.random() * 11,
        wide = 2.6 + f.random() * 1.4;
      if (Math.abs(wrapAngle(a - gate)) < 0.45) continue; // the way in
      f.tube(rock[i % 3], Math.cos(a) * d, -2, Math.sin(a) * d, wide, 0.5, h, 6, Math.sin(a) * 0.12, i, -Math.cos(a) * 0.12);
    }
  } else if (light.style === 4) {
    // stacked drums, narrower as they climb, like a guttered candle
    for (let k = 0; k < 6; k++) f.tube(k % 2 ? ink : CREAM, 0, (k * H) / 6, 0, R * (1 - k * 0.012), R * (0.9 - k * 0.012), H / 6, 10);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      f.beam(
        CREAM,
        [Math.cos(a) * (R + 0.1), H, Math.sin(a) * (R + 0.1)],
        [Math.cos(a) * (R + 0.2), H - 4 - f.random() * 9, Math.sin(a) * (R + 0.2)],
        0.5,
        0.2,
        5,
      );
    }
  } else if (light.style === 5) {
    // the last and tallest: spiral painted, buttressed
    const n = 72,
      m = 36; // fine enough that the painted spiral has a clean edge
    for (let k = 0; k < n; k++)
      for (let s = 0; s < m; s++) {
        const a0 = (s / m) * TAU,
          a1 = ((s + 1) / m) * TAU,
          y0 = (k / n) * H,
          y1 = ((k + 1) / n) * H;
        f.quad(
          (s + k) % 18 < 8 ? ink : CREAM,
          [Math.cos(a1) * R, y0, Math.sin(a1) * R],
          [Math.cos(a0) * R, y0, Math.sin(a0) * R],
          [Math.cos(a0) * R, y1, Math.sin(a0) * R],
          [Math.cos(a1) * R, y1, Math.sin(a1) * R],
        );
      }
  } else for (let k = 0; k < bands; k++) f.tube(k % 2 ? CREAM : ink, 0, k * (H / bands), 0, R, R, H / bands, 14);
}

function windingStair(f, R, H, turn0) {
  const outer = R + STAIR,
    stepsPerTurn = 26,
    total = Math.floor((H / PITCH) * stepsPerTurn);
  for (let i = 0; i <= total; i++) {
    const a = turn0 + ((i + 0.5) / stepsPerTurn) * TAU,
      y = ((i + 0.5) / stepsPerTurn) * PITCH,
      r = R + STAIR / 2;
    f.box(
      i % 2 ? '#d8bd93' : '#c9aa80',
      Math.cos(a) * r,
      y - 0.11,
      Math.sin(a) * r,
      STAIR + 0.3,
      0.22,
      ((outer * TAU) / stepsPerTurn) * 1.02,
      0,
      -a,
      0,
    );
    if (i % 2 === 0) f.box(IRON, Math.cos(a) * (outer - 0.1), y + 0.5, Math.sin(a) * (outer - 0.1), 0.08, 1.05, 0.08, 0, -a, 0);
    if (i < total) {
      const b = a + TAU / stepsPerTurn,
        y2 = y + PITCH / stepsPerTurn;
      f.beam(
        BRASS,
        [Math.cos(a) * (outer - 0.1), y + 1.02, Math.sin(a) * (outer - 0.1)],
        [Math.cos(b) * (outer - 0.1), y2 + 1.02, Math.sin(b) * (outer - 0.1)],
        0.055,
        0.055,
        4,
      );
      if (i % 4 === 0)
        f.beam(
          IRON,
          [Math.cos(a) * (R - 0.2), y - 1.5, Math.sin(a) * (R - 0.2)],
          [Math.cos(a) * (outer - 0.3), y - 0.2, Math.sin(a) * (outer - 0.3)],
          0.09,
          0.09,
          4,
        );
    }
  }
}

function lampRoom(f, R, H, gapFrom, gapWide, style) {
  const deck = R + STAIR + 1.3,
    segs = 28;
  for (let i = 0; i < segs; i++) {
    const a = ((i + 0.5) / segs) * TAU;
    let g = (a - gapFrom) / TAU;
    g = (g - Math.floor(g)) * TAU;
    if (g < gapWide) continue;
    f.box(
      i % 2 ? '#b98f62' : '#c79d6e',
      (Math.cos(a) * deck) / 2,
      H - 0.15,
      (Math.sin(a) * deck) / 2,
      deck,
      0.3,
      ((deck * TAU) / segs) * 1.03,
      0,
      -a,
      0,
    );
    f.box(IRON, Math.cos(a) * (deck - 0.12), H + 0.5, Math.sin(a) * (deck - 0.12), 0.09, 1.1, 0.09, 0, -a, 0);
    f.box(BRASS, Math.cos(a) * (deck - 0.12), H + 1.05, Math.sin(a) * (deck - 0.12), 0.1, 0.1, ((deck * TAU) / segs) * 1.03, 0, -a, 0);
  }
  f.tube(IRON, 0, H, 0, 2.3, 2.3, 0.9, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    f.beam(IRON, [Math.cos(a) * 2.1, H + 0.8, Math.sin(a) * 2.1], [Math.cos(a) * 2.1, H + 4.6, Math.sin(a) * 2.1], 0.09, 0.09, 4);
  }
  const roof = [ROOF, '#d8443a', '#2f5f8f', '#3f8f7a', '#8a2f5c', '#e0762c'][style % 6];
  f.tube(roof, 0, H + 4.5, 0, 3.1, 0.35, 2.7, 10)
    .ball(BRASS, 0, H + 7.5, 0, 0.42)
    .tube(BRASS, 0, H + 7.6, 0, 0.08, 0.05, 2.4, 5);
  f.box(BRASS, 0.55, H + 9.5, 0, 1.4, 0.5, 0.06);
}

/** One lamp: the crystal, its two turning beams, and the light it throws when woken. */
class Lamp {
  constructor(group, y, length) {
    this.on = 0;
    this.lit = false;
    this.head = new THREE.Group();
    this.head.position.y = y;
    this.phase = y * 1.7; // no two wink together
    const f = new Forge(3);
    f.shade = 0.12;
    f.ball('#ffd98a', 0, 0, 0, 0.95, 1.5, 0.95, 1);
    this.crystal = f.geometry();
    this.dark = new THREE.MeshLambertMaterial({ color: 0x6f86a8, flatShading: true });
    this.warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.5, 0.85) });
    this.core = new THREE.Mesh(this.crystal, this.dark);
    this.head.add(this.core);
    const cone = new THREE.CylinderGeometry(length * 0.05, 0.9, length, 20, 1, true);
    cone.scale(1, -1, 1);
    cone.translate(0, -length / 2, 0);
    cone.rotateZ(Math.PI / 2);
    this.material = beamMaterial();
    for (const s of [0, Math.PI]) {
      const m = new THREE.Mesh(cone, this.material);
      m.rotation.y = s;
      m.rotation.z = 0.02;
      m.renderOrder = 6;
      m.frustumCulled = false;
      this.head.add(m);
    }
    this.glint = { value: 0 };
    this.ember = 0; // how near a dark lamp is to waking
    // a flare that holds its size with distance, so a woken lamp can be steered by from across the map
    this.flare = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...air, uOn: this.glint },
        vertexShader:
          'varying vec2 vP; varying float vNear; void main(){ vP=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); vNear=smoothstep(8.,70.,-c.z); c.xyz*=1.-min(6./max(-c.z,1.),.6); c.xy+=position.xy*(3.5-c.z*.03); gl_Position=projectionMatrix*c; }',
        fragmentShader:
          'uniform float uOn,uNight; varying vec2 vP; varying float vNear; void main(){ float r=length(vP); float star=pow(max(0.,1.-abs(vP.x*vP.y)*28.),3.)*pow(max(0.,1.-r),2.); float a=(pow(max(0.,1.-r),4.)*1.1+star*.7)*uOn*(.75+uNight*.4)*mix(.12,1.,vNear); gl_FragColor=vec4(vec3(1.,.82,.45),min(a,1.)); }',
      }),
    );
    this.flare.frustumCulled = false;
    this.flare.renderOrder = 7;
    this.head.add(this.flare);
    group.add(this.head);
  }
  light(instant) {
    this.lit = true;
    if (instant) this.on = 1;
    this.core.material = this.warm;
  }
  update(dt, t) {
    if (!this.lit) {
      // the glass of a dark lamp still catches the sun now and then, and that can be seen for miles
      const wink = Math.max(0, Math.sin(t * 0.8 + this.phase)) ** 24;
      this.glint.value = Math.max(wink * 0.5, this.ember * (0.7 + 0.3 * Math.sin(t * 9)));
      return;
    }
    this.on = Math.min(1, this.on + dt * 0.3);
    this.material.uniforms.uOn.value = this.glint.value = this.on;
    this.head.rotation.y = t * 0.32;
    this.core.scale.setScalar(1 + Math.sin(t * 3) * 0.04);
  }
}

/** A striped gate with two burning lamps where the stair begins, so nobody has to walk round looking for it. */
function stairGate(f, R, angle) {
  f.at(Math.cos(angle) * R, 0, Math.sin(angle) * R, 0, -angle, 0, () => {
    for (const x of [0.4, STAIR + 0.75]) {
      for (let k = 0; k < 5; k++) f.tube(k % 2 ? CREAM : '#d8443a', x, k * 0.62, 0, 0.15, 0.15, 0.62, 7);
      f.tube(IRON, x, 3.1, 0, 0.26, 0.2, 0.1, 7).on('glow', () => f.ball('#ffcf7a', x, 3.48, 0, 0.27, 0.34, 0.27, 1));
    }
    f.beam('#d8443a', [0.4, 2.95, 0], [STAIR + 0.75, 2.95, 0], 0.1, 0.1, 6);
    for (let k = 0; k < 4; k++) {
      const x = 0.75 + k * ((STAIR - 0.1) / 4);
      f.on('double', () => f.triangles([x, 2.88, 0, x + 0.46, 2.88, 0, x + 0.23, 2.3, 0], k % 2 ? CREAM : '#f0b23a'));
    }
  });
}

export class Lighthouses {
  constructor(scene) {
    this.list = LIGHTS.map((light, i) => this.raise(scene, light, 3.3 + (light.style === 5 ? 0.6 : 0), light.tall, i));
    this.mother = this.raiseMother(scene);
    this.list.push(this.mother);
  }
  raise(scene, place, R, H, i) {
    const y = groundHeight(place.x, place.z),
      f = new Forge(40 + i);
    const levels = H / PITCH,
      a0 = 0.6 + i,
      end = a0 + levels * TAU,
      gap = 0.54 * TAU; // the last steps come up in the open: more than half a turn without boards overhead
    f.tube(STONE, 0, -3, 0, R + STAIR + 1.6, R + STAIR + 0.7, 3.12, 16);
    towerBody(f, place, R, H - 0.06, a0 - 0.14); // its cap just under the gallery boards
    windingStair(f, R, H, a0);
    lampRoom(f, R, H, end - gap, gap, place.style);
    const foot = a0 - 0.14;
    stairGate(f, R, foot);
    place.gate = { angle: foot, reach: R + STAIR / 2 };
    // a door that has been shut a long time, and round windows
    f.at(Math.cos(a0 - 0.5) * R, 0, Math.sin(a0 - 0.5) * R, 0, -(a0 - 0.5), 0, () => {
      f.box(IRON, 0.05, 1.4, 0, 0.5, 2.8, 1.7).box(BRASS, 0.32, 1.3, 0.5, 0.1, 0.25, 0.12);
    });
    for (let k = 0; k < 4; k++) {
      const a = a0 + 2 + k * 1.9;
      f.at(Math.cos(a) * R, 7 + (k * (H - 10)) / 4, Math.sin(a) * R, 0, -a, 0, () =>
        f.ring(BRASS, 0.06, 0, 0, 0.62, 0.14, 0, Math.PI / 2, 0, TAU, 10).ball('#33406a', 0, 0, 0, 0.12, 0.55, 0.55),
      );
    }
    const group = f.group();
    group.position.set(place.x, y, place.z);
    scene.add(group);
    addShape(group);
    addPost(place.x, place.z, R, y - 5, y + H);
    addPost(place.x, place.z, 2.4, y + H, y + H + 5);
    addStair(place.x, place.z, R, R + STAIR, y, y + H, PITCH, a0);
    addDeck(place.x, place.z, R + STAIR + 1.3, y + H, end - gap, gap);
    return {
      place,
      group,
      y,
      top: y + H,
      lamp: new Lamp(group, H + 2.7, 420),
      stairAngle: a0,
      R,
      rim: R + STAIR + 1.3,
      open: { middle: end - gap / 2, half: gap / 2 },
    };
  }
  raiseMother(scene) {
    const y = groundHeight(HOME.x, HOME.z),
      f = new Forge(99),
      H = 12;
    // a broad stone hall you can walk straight up, with a great cage lamp on top
    f.tube(STONE, 0, -3, 0, 13, 12, 7, 12).tube(CREAM, 0, 4, 0, 9, 8, H - 4, 12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.26;
      f.beam('#d8443a', [Math.cos(a) * 9.2, 4, Math.sin(a) * 9.2], [Math.cos(a) * 8.3, H + 0.4, Math.sin(a) * 8.3], 0.5, 0.4, 5);
    }
    f.tube('#c79d6e', 0, H - 0.3, 0, 9.4, 9.4, 0.5, 20);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      f.limb(
        BRASS,
        [
          [Math.cos(a) * 3.6, H, Math.sin(a) * 3.6],
          [Math.cos(a) * 4.4, H + 5, Math.sin(a) * 4.4],
          [Math.cos(a) * 2.6, H + 10, Math.sin(a) * 2.6],
          [0, H + 12.5, 0],
        ],
        [0.3, 0.26, 0.22, 0.18],
        6,
      );
    }
    f.ring(BRASS, 0, H + 5, 0, 4.4, 0.24, Math.PI / 2, 0, 0, TAU, 20).ball(BRASS, 0, H + 13, 0, 0.9);
    f.box('#c79d6e', 0, H / 2 - 0.15, -19, 4.2, 0.5, 24.4, -Math.atan2(H, 21), 0, 0);
    for (const s of [-1, 1]) {
      f.beam(BRASS, [s * 2.1, 1, -29.5], [s * 2.1, H + 1, -8.6], 0.1, 0.1, 5);
      for (let k = 0; k < 7; k++) f.box(IRON, s * 2.1, (k / 7) * H + 0.9, -29 + k * 3, 0.12, 1.4, 0.12);
    }
    const group = f.group();
    group.position.set(HOME.x, y, HOME.z);
    scene.add(group);
    addShape(group);
    addPost(HOME.x, HOME.z, 12.2, y - 5, y + 4);
    addPost(HOME.x, HOME.z, 8.7, y, y + H + 0.15); // the wall stands back from the edge, so that the ramp runs level on to the roof
    addDeck(HOME.x, HOME.z, 9.4, y + H + 0.15, 0, 0);
    addBlock(HOME.x, HOME.z - 19, 4.2, 21, 0, y - 1, y + 0.05, y + H + 0.15, true);
    addPost(HOME.x, HOME.z, 2.2, y + H, y + H + 9);
    const lamp = new Lamp(group, H + 6, 900);
    lamp.head.scale.setScalar(2.3);
    return { place: HOME, group, y, top: y + H, lamp, R: 9, rim: 9 };
  }
  update(dt, t) {
    for (const l of this.list) l.lamp.update(dt, t);
  }
}
