// The little pictures on Oona's chart: one for every place, the crab, the boat, the wind rose, and the beasts sewn into the dark cloth.
const INK = '#2b2347',
  PAPER = '#fff3d6',
  RED = '#d8432f',
  GOLD = '#f2b33d',
  TEAL = '#1f8f92';
const FONT = '"Alegreya Sans SC"';

/** Each sign is a stack of [colour, path] fills and [colour, path, width] strokes, drawn in a box 44 units wide. */
const SIGNS = {
  marigold: [
    ['#33456f', 'M-22 3H22L17 14H-17Z'],
    [PAPER, 'M-15 -5H14V3H-17Z'],
    [RED, 'M-9 -17h6v12h-6z M2 -17h6v12h-6z'],
    [GOLD, 'M-22 3H22V6H-21Z'],
  ],
  grandmother: [
    ['#5b7fa6', 'M-22 3C-18 -12 3 -13 12 -1L19 -12L21 -2L25 4L13 6C4 15 -17 15 -22 3Z'],
    ['#dbe8ee', 'M-20 7C-10 10 0 10 8 7C0 15 -15 15 -20 7Z'],
    [INK, 'M-14 -1h3v3h-3z'],
  ],
  anchors: [
    ['#4a4f74', 'M0 -13V12M-13 3C-12 11 -6 13 0 13S12 11 13 3M-8 -6H8', 4.6],
    ['#4a4f74', 'M4 -16A4 4 0 1 1 -4 -16A4 4 0 1 1 4 -16', 3],
  ],
  choir: [
    [GOLD, 'M-11 8C-10 -9 -6 -14 0 -14S10 -9 11 8Z'],
    ['#b9762a', 'M-14 7H14V11H-14Z'],
    ['#b9762a', 'M-3 11H3V15H-3Z'],
  ],
  kelpwood: [['#3f8f5f', 'M-11 15C-17 5 -5 0 -11 -14M0 15C-6 4 6 -2 0 -18M11 15C5 5 17 0 11 -12', 5.4]],
  hourglass: [
    ['#e8606e', 'M-20 15V-1A20 17 0 0 1 20 -1V15H11V1A11 10 0 0 0 -11 1V15Z'],
    [GOLD, 'M-6 -4H6L1 5L6 14H-6L-1 5Z'],
  ],
  boats: [
    [RED, 'M-16 8H16L11 16H-11Z'],
    [GOLD, 'M-12 -2H14L9 6H-8Z'],
    [TEAL, 'M-14 -12H9L5 -4H-10Z'],
  ],
  minnow: [
    [GOLD, 'M-20 3C-18 -8 12 -9 19 1L25 -5V11L19 6C12 14 -18 14 -20 3Z'],
    ['#b9762a', 'M-6 -6V-14H4V-6Z'],
    ['#bff4ee', 'M-9 2A3.4 3.4 0 1 1 -9.1 2 M2 2A3.4 3.4 0 1 1 1.9 2'],
  ],
  pearls: [
    ['#a884cf', 'M-18 2C-14 -18 14 -18 18 2Z'],
    ['#7d5aa8', 'M-18 5H18C14 17 -14 17 -18 5Z'],
    ['#ffffff', 'M5 2A5 5 0 1 1 -5 2A5 5 0 1 1 5 2'],
  ],
  undertown: [
    ['#8f84b8', 'M-5 15V-10L0 -20L5 -10V15Z'],
    ['#d98f7c', 'M-20 15V0L-13 -8L-6 0V15Z'],
    ['#7fa8a6', 'M6 15V2L13 -6L20 2V15Z'],
    [GOLD, 'M-15 5h4v5h-4z M11 6h4v5h-4z M-2 -8h4v4h-4z'],
  ],
  bells: [
    ['#8a7fe0', 'M-9 0C-11 6 -6 9 -9 17M0 0C-3 7 3 10 0 19M9 0C7 6 12 9 9 17', 3],
    ['#e29cf5', 'M-18 2C-17 -20 17 -20 18 2L12 -1L6 3L0 -1L-6 3L-12 -1Z'],
    [PAPER, 'M-9 -7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M3 -7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0'],
  ],
  crab: [
    [RED, 'M-16 6C-16 -4 16 -4 16 6S-16 16 -16 6Z'],
    [RED, 'M-14 6L-23 1V-6M14 6L23 1V-6M-13 11L-21 16M13 11L21 16', 3.6],
    [PAPER, 'M-8 -1V-13H8V-1Z'],
    ['#4a3f6e', 'M-11 -12L0 -22L11 -12Z'],
    [GOLD, 'M-4 -10h4v5h-4z'],
  ],
};
/** Gold thread on dark cloth: a serpent, a whale and a paper ship, for the waters nobody has sailed yet. */
const BEASTS = [
  [
    104,
    92,
    1.15,
    'M-52 22C-52 -12 -28 -12 -28 12S-6 34 -6 8S18 -18 20 8S40 28 44 4C46 -14 58 -20 66 -10L78 -8L68 0C62 4 58 0 54 6M62 -9v1M-52 22L-64 14M-52 22L-62 30M8 -10L12 -20L17 -9M-42 -4L-38 -14L-33 -4',
  ],
  [
    712,
    716,
    1.2,
    'M-50 6C-44 -22 4 -26 24 -2L42 -20L44 -4L56 4L30 10C10 28 -40 28 -50 6ZM-34 2v1M-46 12C-30 18 -14 18 0 12M-20 -20C-22 -32 -32 -34 -36 -30M-20 -20C-18 -34 -8 -36 -4 -31',
  ],
  [
    80,
    640,
    1.05,
    'M-34 10H34L22 26H-24ZM0 10V-34L-26 4H0M4 -28C22 -20 26 -8 24 4H4M-52 34C-44 28 -38 28 -30 34S-14 40 -6 34S10 28 18 34S34 40 42 34',
  ],
];
const paths = new Map(),
  path = (d) => {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d);
  };

/** One place's own picture. Sunk ones show faint under the water; a gold star marks a keepsake already taken. */
export function drawWonder(g, x, y, id, k, state = {}) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineJoin = g.lineCap = 'round';
  g.globalAlpha = state.lost ? 0.55 : 1;
  for (const [, d, width = 0] of SIGNS[id]) {
    g.strokeStyle = PAPER;
    g.lineWidth = width + 5;
    g.stroke(path(d));
  }
  for (const [ink, d, width] of SIGNS[id]) {
    if (width) {
      g.strokeStyle = ink;
      g.lineWidth = width;
      g.stroke(path(d));
    } else {
      g.fillStyle = ink;
      g.fill(path(d));
    }
  }
  g.globalAlpha = 1;
  if (state.kept) drawStar(g, 17, 11, 8.5);
  g.restore();
}
function drawStar(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283 - 1.5708,
      d = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.stroke();
  g.fillStyle = GOLD;
  g.fill();
}
/** A striped tower: beams and a glow once it burns, a cold lamp until then. */
export function drawLight(g, x, y, ink, k, lit) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineJoin = 'round';
  if (lit) {
    const glow = g.createRadialGradient(0, -13, 2, 0, -13, 34);
    glow.addColorStop(0, 'rgba(255,226,130,.95)');
    glow.addColorStop(1, 'rgba(255,180,50,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, -13, 34, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,240,180,.85)';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(s * 34, -21);
      g.lineTo(s * 34, -5);
      g.fill();
    }
  }
  const tower = path('M-8 14L-5 -8H5L8 14Z');
  g.strokeStyle = PAPER;
  g.lineWidth = 5;
  g.stroke(tower);
  g.stroke(path('M-6 -8V-17L0 -23L6 -17V-8Z'));
  g.fillStyle = PAPER;
  g.fill(tower);
  g.fillStyle = ink;
  g.fill(path('M-8 14L-7 7H7L8 14Z M-6.2 1L-5.5 -5H5.5L6.2 1Z'));
  g.fill(path('M-6 -17L0 -23L6 -17Z'));
  g.fillStyle = lit ? '#ffcf4a' : '#4b4468';
  g.fill(path('M-5 -17H5V-9H-5Z'));
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  g.stroke(tower);
  g.stroke(path('M-7 -8H7M-5 -17H5V-9H-5Z'));
  g.restore();
}
export function drawLabel(g, text, x, y, size) {
  g.font = `700 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 5;
  g.strokeStyle = 'rgba(255,246,222,.96)';
  g.strokeText(text, x, y);
  g.fillStyle = INK;
  g.fillText(text, x, y);
}
export function drawFlag(g, x, y) {
  g.fillStyle = RED;
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.stroke(new Path2D(`M${x} ${y}V${y - 24}`));
  g.fill(new Path2D(`M${x} ${y - 24}L${x + 17} ${y - 18}L${x} ${y - 12}Z`));
}
export function drawTraveller(g, x, y, heading, k) {
  g.save();
  g.translate(x, y);
  g.rotate(heading);
  g.scale(k, k);
  const arrow = path('M11 0L-7 7L-3.5 0L-7 -7Z');
  g.lineWidth = 3.4;
  g.strokeStyle = '#fff';
  g.stroke(arrow);
  g.fillStyle = '#128089';
  g.fill(arrow);
  g.restore();
}
export function drawBoat(g, x, y, k = 1.2) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  const boat = path('M-8 3H8L5 8H-5ZM0 1V-11L8 1Z');
  g.lineWidth = 2.4;
  g.strokeStyle = '#fff';
  g.stroke(boat);
  g.fillStyle = RED;
  g.fill(boat);
  g.restore();
}
/** North, and the way the wind is blowing. */
export function drawRose(g, x, y, wind) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, 50, 0, 7);
  g.fillStyle = PAPER;
  g.fill();
  g.strokeStyle = GOLD;
  g.lineWidth = 5;
  g.stroke();
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate(i * 0.7854);
    g.fillStyle = i ? 'rgba(43,35,71,.4)' : INK;
    g.fill(path(i % 2 ? 'M0 -22L6 -6H-6Z' : 'M0 -34L6 -6H-6Z'));
    g.restore();
  }
  g.font = `700 16px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = INK;
  g.fillText('N', 0, -40);
  g.rotate(wind);
  g.strokeStyle = g.fillStyle = TEAL;
  g.lineWidth = 7;
  g.stroke(path('M-36 0H22'));
  g.fill(path('M42 0L18 -12V12Z'));
  g.restore();
}
/** The unsailed cloth: night blue, lines of bearing, stars and beasts in gold thread. */
export function sewCloth(g, size, random) {
  const k = g.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size * 0.75);
  k.addColorStop(0, '#34407a');
  k.addColorStop(1, '#1d1d4a');
  g.fillStyle = k;
  g.fillRect(0, 0, size, size);
  g.strokeStyle = 'rgba(242,190,96,.2)';
  g.lineWidth = 1.2;
  for (const [x, y] of [
    [722, 82],
    [90, 720],
  ])
    for (let i = 0; i < 16; i++) {
      const a = i * 0.3927;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 1200, y + Math.sin(a) * 1200);
      g.stroke();
    }
  g.fillStyle = '#f7d58a';
  for (let i = 0; i < 130; i++) {
    g.globalAlpha = 0.25 + random() * 0.6;
    g.beginPath();
    g.arc(random() * size, random() * size, 0.8 + random() * 1.5, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = GOLD;
  for (const [x, y, s, d] of BEASTS) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.lineWidth = 2.8;
    g.stroke(path(d));
    g.restore();
  }
  g.lineWidth = 4;
  g.strokeRect(9, 9, size - 18, size - 18);
  g.lineWidth = 1.4;
  g.strokeRect(16, 16, size - 32, size - 32);
}
