// Standing water left in the street of Undertown: a true mirror of the houses, the lit clock and whoever walks past.
import * as THREE from 'three';
import { air, SKY_GLSL } from './atmosphere.js';
import { placeById } from '../places.js';
import { groundHeight } from './terrain.js';

/** x, z from the middle of the street, then half width and half length, in metres. */
const POOLS = [
  [1.4, -8.6, 4.6, 2.1],
  [-3.4, -13.5, 2.6, 1.7],
  [3.4, -19, 2.4, 2.6],
  [-1.6, -25, 3.6, 2],
  [2.6, -33, 3.4, 2.2],
  [-3, 2, 3, 3.4],
  [3.2, 9, 2.6, 2],
  [-0.6, 20, 4, 2.4],
  [2.4, 33, 3, 2.6],
];
const NEAR = 95,
  LIFT = 0.05;

export class Puddles {
  /** hidden: what the mirror can do without (sand, coral, litter), so a second look at the street stays cheap. */
  constructor(scene, hidden) {
    const p = placeById('undertown'),
      y = groundHeight(p.x, p.z) + LIFT;
    this.mirrored = true;
    this.hidden = hidden;
    this.level = y;
    this.eye = new THREE.PerspectiveCamera();
    this.target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
    this.uniforms = {
      ...air,
      clear: { value: 1 },
      mirror: { value: this.target.texture },
      toMirror: { value: new THREE.Matrix4() },
      middle: { value: new THREE.Vector2(p.x, p.z) },
      pools: { value: POOLS.map((q) => new THREE.Vector4(...q)) },
    };
    const water = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: this.uniforms,
      vertexShader:
        'uniform mat4 toMirror; varying vec4 vMirror; varying vec3 vAt; void main(){ vec4 w=modelMatrix*vec4(position,1.); vAt=w.xyz; vMirror=toMirror*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `
${SKY_GLSL}
uniform sampler2D mirror; uniform float clear; uniform vec2 middle; uniform vec4 pools[${POOLS.length}]; varying vec4 vMirror; varying vec3 vAt;
float ph(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float pn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 at = vAt.xz - middle; float full = -9.0;
  for (int i = 0; i < ${POOLS.length}; i++) full = max(full, 1.0 - length((at - pools[i].xy) / pools[i].zw));
  full += (pn(at * 0.8) - 0.5) * 0.55 + (pn(at * 2.6) - 0.5) * 0.16;
  float wet = smoothstep(-0.28, 0.05, full), deep = smoothstep(0.05, 0.1, full);
  if (wet < 0.01) discard;
  // the lightest breath of wind across it
  vec2 shiver = vec2(pn(at * 3.0 + uTime * 0.5), pn(at * 3.0 - uTime * 0.4 + 9.0)) - 0.5;
  vec3 seen = texture2D(mirror, vMirror.xy / vMirror.w + shiver * vec2(0.006, 0.016)).rgb;
  if (clear < 0.5) seen = skyColor(normalize(reflect(vAt - cameraPosition, vec3(0., 1., 0.))));
  float slant = 1.0 - normalize(cameraPosition - vAt).y;
  vec3 water = mix(vec3(0.02, 0.05, 0.08), seen * 1.05, 0.5 + 0.45 * slant * slant) + smoothstep(0.1, 0.05, full) * deep * 0.05;
  gl_FragColor = vec4(mix(vec3(0.03, 0.02, 0.07), throughAir(water, vAt, cameraPosition), deep), mix(wet * 0.42, 0.97, deep));
}`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 84).rotateX(-Math.PI / 2), water);
    this.mesh.position.set(p.x, y, p.z);
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
    this.mesh.onBeforeRender = (renderer, world, camera) => this.reflect(renderer, world, camera);
  }
  /** Gone once the sea is over the street, and not drawn at all from far away. */
  update(eye, sea) {
    this.uniforms.clear.value = Number(this.mirrored);
    this.mesh.visible = sea < this.level - 0.3 && Math.hypot(eye.x - this.mesh.position.x, eye.z - this.mesh.position.z) < NEAR;
  }

  /** Look at the street from under it: the eye turned over the water plane, clipped so nothing below shows. */
  reflect(renderer, scene, camera) {
    const e = this.eye;
    if (camera === e || !this.mirrored || camera.position.y <= this.level) return;
    const buffer = renderer.getDrawingBufferSize(size);
    this.target.setSize(buffer.x >> 1, buffer.y >> 1);
    from.setFromMatrixPosition(camera.matrixWorld);
    look.set(0, 0, -1).transformDirection(camera.matrixWorld);
    up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    e.position.set(from.x, 2 * this.level - from.y, from.z);
    e.up.set(up.x, -up.y, up.z);
    look.y *= -1;
    e.lookAt(look.add(e.position));
    e.updateMatrixWorld();
    e.projectionMatrix.copy(camera.projectionMatrix);
    this.uniforms.toMirror.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(e.projectionMatrix)
      .multiply(e.matrixWorldInverse);
    // lean the near plane onto the water (Lengyel's oblique frustum)
    plane.setFromNormalAndCoplanarPoint(UP, at.set(0, this.level, 0)).applyMatrix4(e.matrixWorldInverse);
    cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const m = e.projectionMatrix.elements;
    corner.set((Math.sign(cut.x) + m[8]) / m[0], (Math.sign(cut.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    cut.multiplyScalar(2 / cut.dot(corner));
    m[2] = cut.x;
    m[6] = cut.y;
    m[10] = cut.z + 1;
    m[14] = cut.w;
    const was = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate,
      shown = this.hidden.map((o) => o.visible);
    this.mesh.visible = false;
    this.hidden.forEach((o) => {
      o.visible = false;
    });
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, e);
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = shadows;
    this.hidden.forEach((o, i) => {
      o.visible = shown[i];
    });
    this.mesh.visible = true;
  }
}
const UP = new THREE.Vector3(0, 1, 0),
  size = new THREE.Vector2(),
  from = new THREE.Vector3(),
  look = new THREE.Vector3(),
  up = new THREE.Vector3(),
  at = new THREE.Vector3(),
  plane = new THREE.Plane(),
  cut = new THREE.Vector4(),
  corner = new THREE.Vector4();
