// The dome overhead: sun, moon, stars, and slow painted clouds in the same colours the distance fades to.
import * as THREE from 'three';
import { air, SKY_GLSL } from './atmosphere.js';

export function makeSky(scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: air,
    vertexShader:
      'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: /* glsl */ `
varying vec3 vDir;
${SKY_GLSL}
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float puff(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+vec2(3.1,1.7); a*=.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  vec3 c = skyColor(d);
  float s = max(dot(d, uSunDir), 0.0);
  float day = 1.0 - uNight;
  // sun by day, a cut moon by night
  float disc = smoothstep(0.99925, 0.99945, s);
  vec3 off = normalize(uSunDir + vec3(0.018, 0.012, 0.0));
  float bite = smoothstep(0.99915, 0.99935, dot(d, off));
  c += uSunColor * mix(disc * (1.0 - bite) * 1.6, disc * 2.2, day);
  // stars
  if (uNight > 0.02 && d.y > 0.0) {
    vec2 sp = d.xz / (d.y + 0.35) * 62.0; vec2 id = floor(sp);
    float r = h2(id); vec2 o = vec2(h2(id + 7.0), h2(id + 13.0)) * 0.7 + 0.15;
    float tw = 0.7 + 0.3 * sin(uTime * 1.6 + r * 80.0);
    c += vec3(0.9, 0.95, 1.0) * smoothstep(0.11, 0.0, length(fract(sp) - o)) * step(0.86, r) * uNight * tw * 1.3 * smoothstep(0.02, 0.2, d.y);
  }
  // clouds: two sheets with lit edges, drawn long by the wind
  if (d.y > 0.015) {
    vec2 q = d.xz / (d.y + 0.11);
    vec2 drift = vec2(uTime * 0.0045, uTime * 0.0016);
    float a = puff(q * vec2(0.62, 1.05) + drift), b = puff(q * vec2(0.62, 1.05) + drift + uSunDir.xz * 0.11);
    float cover = smoothstep(0.5, 0.66, a) * smoothstep(0.015, 0.12, d.y);
    float lit = clamp((a - b) * 5.0 + 0.62, 0.0, 1.0);
    vec3 shade = mix(uBand, uHorizon, 0.55) * mix(0.8, 0.45, uNight);
    vec3 bright = mix(uHorizon, vec3(1.0), 0.45) * mix(1.08, 0.5, uNight) + uSunColor * pow(s, 6.0) * 0.4;
    c = mix(c, mix(shade, bright, lit), cover * 0.86);
    float high = smoothstep(0.52, 0.8, puff(q * vec2(0.5, 3.2) + drift * 2.0 + 20.0)) * smoothstep(0.1, 0.4, d.y);
    c = mix(c, bright, high * 0.3);
  }
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);
  return dome;
}
