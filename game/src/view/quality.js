// Keeps slow machines playable: when frames run late, gives up sharpness first, then shadow detail, then the mirror in the puddles.
const STEPS = [
  { scale: 1, samples: 4, shadow: 4096, everyShadow: 1, mirror: true },
  { scale: 0.85, samples: 4, shadow: 2048, everyShadow: 1, mirror: true },
  { scale: 0.7, samples: 2, shadow: 2048, everyShadow: 2, mirror: true },
  { scale: 0.6, samples: 0, shadow: 1024, everyShadow: 3, mirror: false },
  { scale: 0.45, samples: 0, shadow: 1024, everyShadow: 6, mirror: false },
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
    this.lateness = seconds > LATE ? this.lateness + Math.min(seconds, 0.3) : Math.max(0, this.lateness - seconds * 0.5);
    if (this.lateness > 1.5 && this.level < STEPS.length - 1) this.set(this.level + 1);
  }
  set(level) {
    this.level = level;
    this.lateness = 0;
    const step = STEPS[level],
      { shadow } = this.world.sun;
    shadow.mapSize.set(step.shadow, step.shadow);
    shadow.map?.dispose();
    shadow.map = null;
    this.world.puddles.mirrored = step.mirror;
    this.post.sharpen(step.samples);
    this.settle();
  }
  /** Before each picture: on the lower steps the shadows are not redrawn every time. */
  beforeFrame() {
    this.renderer.shadowMap.autoUpdate = false;
    if (this.frames++ % STEPS[this.level].everyShadow === 0 || !this.world.sun.shadow.map) this.renderer.shadowMap.needsUpdate = true;
  }
}
