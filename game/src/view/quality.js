// Keeps slow machines playable: when frames run late, gives up sharpness first, then shadow detail, the mirror in the puddles, and how far off small things are drawn.
import { air } from '../world/atmosphere.js';

const STEPS = [
  { scale: 1, samples: 4, shadow: 4096, span: 120, everyShadow: 1, mirror: true, reach: 1 },
  { scale: 0.85, samples: 4, shadow: 2048, span: 120, everyShadow: 1, mirror: true, reach: 1 },
  { scale: 0.7, samples: 2, shadow: 2048, span: 90, everyShadow: 2, mirror: true, reach: 0.75 },
  { scale: 0.6, samples: 0, shadow: 1024, span: 50, everyShadow: 2, mirror: false, reach: 0.5 },
  { scale: 0.45, samples: 0, shadow: 512, span: 26, everyShadow: 3, mirror: false, reach: 0.22, plain: true },
];
const LATE = 0.026; // seconds: under about 38 frames a second

export class Quality {
  /** `settle` is called whenever the drawing size has to change. */
  constructor(renderer, post, world, settle) {
    Object.assign(this, { renderer, post, world, settle, level: 0, lateness: 0, frames: 0 });
  }
  get scale() {
    return STEPS[this.level].scale;
  }
  /** Give each frame's real length; a second and a half of late ones costs a step. */
  watch(seconds) {
    if (this.fixed) return;
    this.lateness = seconds > LATE ? this.lateness + Math.min(seconds, 0.3) : Math.max(0, this.lateness - seconds * 0.5);
    if (this.lateness > 1.5 && this.level < STEPS.length - 1) this.set(this.level + 1);
  }
  /** What the player asked for: a step to stay on, or -1 to find one. */
  choose(level) {
    this.fixed = level >= 0;
    this.set(Math.max(0, level));
  }
  set(level) {
    this.level = level;
    this.lateness = 0;
    const step = STEPS[level],
      { shadow } = this.world.sun;
    shadow.mapSize.set(step.shadow, step.shadow);
    shadow.map?.dispose();
    shadow.map = null;
    Object.assign(shadow.camera, { left: -step.span, right: step.span, top: step.span, bottom: -step.span });
    shadow.camera.updateProjectionMatrix();
    this.world.reach = step.reach;
    this.world.puddles.mirrored = step.mirror;
    air.uPlain.value = Number(Boolean(step.plain));
    this.post.lighten(Boolean(step.plain));
    this.post.sharpen(step.samples);
    this.settle();
  }
  /** Before each picture: on the lower steps the shadows are not redrawn every time. */
  beforeFrame() {
    this.renderer.shadowMap.autoUpdate = false;
    if (this.frames++ % STEPS[this.level].everyShadow === 0 || !this.world.sun.shadow.map) this.renderer.shadowMap.needsUpdate = true;
  }
}
