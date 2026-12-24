// Keyboard and mouse, gathered into held keys, fresh presses and mouse travel.
export class Input {
  constructor(surface) {
    this.surface = surface;
    this.held = new Set();
    this.fresh = new Set();
    this.dx = 0;
    this.dy = 0;
    this.wheel = 0;
    this.aim = false;
    this.click = false;
    this.locked = false;
    this.drag = false;
    this.free = 0; // when Esc let the mouse go without a pause: it still looks around, and the next key takes it back
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (this.free && performance.now() - this.free > 1400) this.grab(); // browsers refuse any sooner
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      this.held.add(e.code);
      this.fresh.add(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => {
      this.held.clear();
      this.aim = false;
      this.drag = false;
    });
    addEventListener('mousemove', (e) => {
      if (this.locked || this.drag || this.free) {
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });
    surface.addEventListener('mousedown', (e) => {
      if (e.button === 2) this.aim = true;
      if (e.button === 0) {
        this.click = true;
        this.drag = true;
      }
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 2) this.aim = false;
      if (e.button === 0) this.drag = false;
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener(
      'wheel',
      (e) => {
        this.wheel += Math.sign(e.deltaY);
      },
      { passive: true },
    );
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === surface;
      if (this.locked) this.free = 0;
    });
  }
  grab() {
    try {
      const p = this.surface.requestPointerLock?.();
      p?.catch?.(() => {});
    } catch {
      /* the drag-look fallback still works */
    }
  }
  release() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  axis(neg, pos) {
    const on = (list) => list.some((k) => this.held.has(k));
    return (on(pos) ? 1 : 0) - (on(neg) ? 1 : 0);
  }
  down(...keys) {
    return keys.some((k) => this.held.has(k));
  }
  pressed(...keys) {
    return keys.some((k) => this.fresh.has(k));
  }
  endFrame() {
    this.fresh.clear();
    this.dx = 0;
    this.dy = 0;
    this.wheel = 0;
    this.click = false;
  }
}
