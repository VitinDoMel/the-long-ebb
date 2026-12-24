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
    this.wanted = false; // the game wants the mouse, whether or not the browser has given it yet; until then it turns the view all the same
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.askAgain();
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
      if (this.locked || this.drag || this.wanted) {
        // the first report after the mouse is taken or let go tells of the jump, not of the hand
        if (this.skip) return void (this.skip = false);
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });
    surface.addEventListener('mousedown', (e) => {
      this.askAgain();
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
      this.skip = true;
    });
  }
  grab() {
    this.wanted = true;
    this.askAgain();
  }
  /** For a second or so after Esc browsers say no, and they always want a key or a click first: keep asking while one is recent. */
  askAgain() {
    if (!this.wanted || this.locked || this.asking) return;
    this.asking = true;
    let tries = 0;
    const again = () => {
        if (this.wanted && !this.locked && ++tries < 12) setTimeout(ask, 200);
        else this.asking = false;
      },
      ask = () => {
        if (!this.wanted || this.locked) return void (this.asking = false);
        try {
          const p = this.surface.requestPointerLock?.();
          if (p?.then) p.then(() => (this.asking = false), again);
          else again();
        } catch {
          this.asking = false; // no such thing here: the mouse goes on turning the view as it is
        }
      };
    ask();
  }
  release() {
    this.wanted = false;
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
