// Every number the world is tuned by: its size, the tide's steps, how feet and wheels behave.
export const WORLD = { size: 2400, cells: 1024, chunks: 16 };
WORLD.half = WORLD.size / 2;
WORLD.step = WORLD.size / WORLD.cells;

/** How far from the middle the going gets heavy, and where it stops. */
export const EDGE = { soft: 1090, hard: 1160 };

/** Sea level after 0..6 lamps are lit, then after the Mother Lamp. */
export const TIDES = [-62, -55, -47, -40, -31, -21, -9, -1.5];
/** Lumens each lamp asks for, by how many are already lit. */
export const LAMP_COST = [2, 3, 3, 4, 4, 5, 5];

export const WALK = {
  walk: 5.2,
  run: 9.6,
  accel: 34,
  airAccel: 9,
  turn: 11,
  jump: 8.6,
  gravity: 23,
  glideFall: 2.6,
  glideSpeed: 15,
  swim: 3.6,
  height: 1.75,
  radius: 0.42,
  stepUp: 0.65,
  maxSlope: 0.86,
};
export const SAIL = { top: 31, push: 11.5, accel: 9.5, brake: 17, drag: 0.16, grip: 4.2, turn: 1.55, gravity: 21, hop: 7.2, maxSlope: 0.72 };
/** The sheet, in radians the boom stands off the hull. Trimmed by hand the sail draws anywhere from `slack` to `best` of what it gives when it trims itself. */
export const SHEET = { in: 0.12, out: 1.25, haul: 0.95, notch: 0.09, slack: 0.5, best: 1.14, snug: 0.09, lost: 0.7 };
export const PICKUP = { foot: 3.2, skiff: 8.5 };
export const DAY_SECONDS = 900;
