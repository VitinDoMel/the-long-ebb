// The light of the day and the air between you and the horizon. Every material in the world is dressed here,
// so land, wrecks and sea all fade into exactly the sky that stands behind them.
import * as THREE from 'three';
import { lerp } from '../kit/random.js';
import { DAY_SECONDS } from '../config.js';

const C = (hex) => new THREE.Color(hex);
/** Keyed by hour. zenith, band, horizon, sun colour, sun strength, light from the sky, light off the ground, ambient strength. */
const HOURS = [
  [0, '#0d1440', '#27336f', '#5a5f9a', '#a9b8ff', 0.75, '#5a6cc0', '#3b3360', 1.25],
  [5, '#1d2a66', '#5b558f', '#d08a86', '#ffb08a', 0.7, '#7c84c4', '#5a4263', 1.3],
  [6.6, '#2f6fa8', '#8fb7bd', '#ffd0a0', '#ffc78c', 2.3, '#9fbfe0', '#a06a68', 1.35],
  [9.5, '#1f7fb4', '#6cc4cc', '#ffe6bf', '#fff0d2', 3.1, '#a9d8ec', '#b98a76', 1.45],
  [14, '#1b86bd', '#7bcfd2', '#fdeccb', '#fff5df', 3.2, '#b4def0', '#bd9079', 1.45],
  [17.2, '#2a6da3', '#8ec0b9', '#ffcf8e', '#ffd08a', 3.0, '#a8c4dc', '#b07468', 1.35],
  [19, '#34397f', '#e0806c', '#ffa24e', '#ff9a5a', 2.2, '#9a8cc4', '#8a4c62', 1.3],
  [20.4, '#1a2358', '#4c4584', '#b8708c', '#b6a6ff', 0.6, '#6c72c0', '#4a3764', 1.3],
  [24, '#0d1440', '#27336f', '#5a5f9a', '#a9b8ff', 0.75, '#5a6cc0', '#3b3360', 1.25],
].map((r) => ({
  hour: r[0],
  zenith: C(r[1]),
  band: C(r[2]),
  horizon: C(r[3]),
  sun: C(r[4]),
  power: r[5],
  sky: C(r[6]),
  ground: C(r[7]),
  fill: r[8],
}));

export const air = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.3) },
  uSunColor: { value: C('#fff0d2') },
  uZenith: { value: C('#1f7fb4') },
  uHer: { value: new THREE.Vector4() }, // Oona, and whether what hides her should open
  uBand: { value: C('#6cc4cc') },
  uHorizon: { value: C('#ffe6bf') },
  uHaze: { value: 0.0005 },
  uSea: { value: -62 },
  uNight: { value: 0 },
  uPlain: { value: 0 }, // 1 on the slowest machines: fine grain on the ground is left out
  uWind: { value: new THREE.Vector2(1, 0) },
};
export const clock = { hour: 8.4, night: 0 };

export const SKY_GLSL = /* glsl */ `
uniform vec3 uSunDir, uSunColor, uZenith, uBand, uHorizon;
uniform vec4 uHer;
uniform float uHaze, uSea, uNight, uTime;
vec3 skyColor(vec3 d) {
  float y = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uBand, smoothstep(0.0, 0.2, y));
  c = mix(c, uZenith, smoothstep(0.1, 0.72, y));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunColor * (pow(s, 5.0) * 0.16 + pow(s, 40.0) * 0.25) * (1.0 - uNight * 0.7);
  return c;
}
vec3 throughAir(vec3 c, vec3 world, vec3 eye) {
  vec3 ray = world - eye;
  float dist = length(ray);
  vec3 dir = ray / max(dist, 0.001);
  float low = clamp((-8.0 - world.y) / 60.0, 0.0, 1.0);
  float f = 1.0 - exp(-pow(dist * uHaze * (1.0 + low * 0.55), 1.35));
  vec3 tint = skyColor(normalize(vec3(dir.x, max(dir.y, 0.0) * 0.6 + 0.012, dir.z)));
  tint = mix(tint, uBand, 0.28 * (1.0 - smoothstep(300.0, 1500.0, dist)));
  return mix(c, tint, min(f, 0.97));
}`;

const FOG_VERT = /* glsl */ `
vec3 airWorld = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;
vAirWorld = airWorld;`;

/**
 * Give a built-in material the world's air. `opts.vertex` runs after begin_vertex, `opts.color` after the vertex
 * colours are applied (with vAirWorld in hand), `opts.glow` just before the air is laid on.
 */
export function dress(material, opts = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, opts.uniforms ?? {});
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vAirWorld;\nuniform float uTime, uSea; uniform vec2 uWind;\n${opts.vertexHead ?? ''}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${opts.vertex ?? ''}`)
      .replace('#include <fog_vertex>', FOG_VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAirWorld;\n${SKY_GLSL}\n${opts.head ?? ''}`)
      .replace('#include <clipping_planes_fragment>', opts.opens ? OPEN_GLSL : '')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${opts.color ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${opts.normal ?? ''}`)
      .replace(
        '#include <opaque_fragment>',
        `${opts.glow ?? ''}\n#include <opaque_fragment>\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, vAirWorld, cameraPosition);`,
      )
      .replace('#include <fog_fragment>', '');
  };
  material.customProgramCacheKey = () => opts.key ?? 'plain';
  return material;
}

/** Between the eye and Oona: away with whatever is within a stride of the line, thinning out dot by dot at the rim. */
const OPEN_GLSL = /* glsl */ `
if (uHer.w > 0.5) {
  vec3 line = uHer.xyz - cameraPosition, part = vAirWorld - cameraPosition;
  float far = length(line), along = dot(part, line) / far;
  if (along < far - 0.95) {
    float wide = length(part - line / far * along), dots = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.00584))));
    if (wide < 0.85 + dots * 0.35) discard;
  }
}`;
/** Everything solid that is not ground: vertex coloured, flat cut, wet and vivid below the water line. */
export const WET_GLSL = /* glsl */ `
float under = smoothstep(uSea + 0.5, uSea - 1.0, vAirWorld.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.9, 1.0), under * 0.6);`;

export const solidMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
  key: 'solid',
  opens: true,
  color: WET_GLSL,
});
export const doubleMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), {
  key: 'double',
  opens: true,
  color: WET_GLSL,
});
/** Thin cloth with the sun behind it. */
export const clothMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), {
  key: 'cloth',
  glow: 'outgoingLight += diffuseColor.rgb * uSunColor * (0.62 - uNight * 0.4);',
});
/** Knitted things: the same light through them, but round, not cut. */
export const woolMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
  key: 'wool',
  glow: 'outgoingLight += diffuseColor.rgb * uSunColor * (0.2 - uNight * 0.12);',
});
/** Lamps, lumens, windows: lit from inside; brighter after dark. */
export const glowMaterial = dress(new THREE.MeshBasicMaterial({ vertexColors: true }), {
  key: 'glow',
  glow: 'outgoingLight *= 1.35 + uNight * 1.6;',
});

const tmp = new THREE.Color();
function mixInto(target, a, b, t) {
  target.copy(a).lerp(tmp.copy(b), t);
}

/** Move the clock and set sun, sky and fill light for the hour. */
export function turnSky(dt, sun, hemi) {
  clock.hour = (clock.hour + (dt * 24) / DAY_SECONDS) % 24;
  let k = 0;
  while (HOURS[k + 1].hour <= clock.hour) k++;
  const a = HOURS[k],
    b = HOURS[k + 1],
    t = (clock.hour - a.hour) / (b.hour - a.hour);
  mixInto(air.uZenith.value, a.zenith, b.zenith, t);
  mixInto(air.uBand.value, a.band, b.band, t);
  mixInto(air.uHorizon.value, a.horizon, b.horizon, t);
  mixInto(air.uSunColor.value, a.sun, b.sun, t);
  mixInto(hemi.color, a.sky, b.sky, t);
  mixInto(hemi.groundColor, a.ground, b.ground, t);
  hemi.intensity = lerp(a.fill, b.fill, t);
  sun.color.copy(air.uSunColor.value);
  sun.intensity = lerp(a.power, b.power, t);
  const day = (clock.hour - 5.6) / 14.2,
    isDay = day > 0 && day < 1;
  const arc = isDay ? day : ((clock.hour + 24 - 19.8) % 24) / 9.8;
  const angle = Math.PI * (0.06 + arc * 0.88);
  air.uSunDir.value.set(Math.cos(angle), Math.sin(angle) * 0.8 + 0.06, isDay ? 0.4 : -0.5).normalize();
  clock.night = isDay ? Math.max(0, 1 - Math.min(day, 1 - day) / 0.06) * 0.6 : 1;
  air.uNight.value += (clock.night - air.uNight.value) * Math.min(1, dt * 0.8 + 0.001);
  return clock;
}
export function setHour(hour) {
  clock.hour = hour;
  air.uNight.value = hour < 5.6 || hour > 19.8 ? 1 : 0;
}
