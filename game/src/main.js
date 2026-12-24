// The Long Ebb. A sea has drained away; you walk and sail its floor, and every lighthouse you wake brings the water up a step.
// So the map is played twice: what lies low is worth reaching before you light, and what lies high is reached by boat after.
//
//   play/        the rules: game.js (what each key does, lamps and tides), journey.js (progress and saving), skiff.js (sailing),
//                traveller.js (running, swimming, gliding), route.js (the lit course, whose lights sing once a lamp burns),
//                lumens.js, keepsakes.js, homecoming.js (the end)
//   characters/  who lives here: old-tenement.js (a walking crab with a house on it), wayfarers.js (six people to warn before the
//                tide), moon-bells.js (a stair of jellyfish that follows the shore; ring them all and one carries you to the next
//                lamp), whales.js, sky-rays.js, and Oona herself
//   world/       the floor and what grows on it, the sea, wind lanes, warm vents, sky, light and air
//   landmarks/   seven lighthouses, ten wonders, the village on the hill
//   view/        camera, HUD, the chart that inks itself as you explore, sound, bloom and colour, quality steps
//   kit/         the paper-model workshop every shape is cut in, and seeded random numbers
//   places.js    the gazetteer: every named place, road, vent and shore;  config.js  every number the world is tuned by
//
// This file loads the world a slice at a time, runs the frame loop, and moves between title, play, chart and pause.
import * as THREE from 'three';
import { Game } from './play/game.js';
import { Journey } from './play/journey.js';
import { Input } from './play/input.js';
import { Hud } from './view/hud.js';
import { chartView, hudView } from './view/readings.js';
import { Sound } from './view/sound.js';
import { orbitShot } from './view/camera-rig.js';
import { stageShot } from './shots.js';
import { Post } from './view/post.js';
import { Quality } from './view/quality.js';

const $ = (s) => document.querySelector(s),
  query = new URLSearchParams(location.search), // ?quality=0..4 starts on that step
  shot = query.get('shot');
const surface = $('#world'),
  renderer = new THREE.WebGLRenderer({ canvas: surface, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const camera = new THREE.PerspectiveCamera(62, 1, 0.12, 7500),
  post = new Post(renderer),
  input = new Input(surface),
  hud = new Hud(),
  sound = new Sound(),
  game = new Game(camera, input, hud, sound);
let quality = null, // measured once the world is up
  last = performance.now(),
  chartOpen = false,
  paused = false,
  miniClock = 0;

function resize() {
  const r = Math.min(devicePixelRatio, 2) * (quality?.scale ?? 1),
    w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(r);
  renderer.setSize(w, h, false);
  post.resize(Math.round(w * r), Math.round(h * r));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function setChart(open) {
  chartOpen = open;
  hud.show('#chart', open);
  sound.play('page');
  if (open) {
    input.release();
    drawChart();
  } else input.grab();
}
function drawChart() {
  game.chart.draw($('#sheet'), chartView(game));
  hud.marks(game.journey, game.traveller.pos, game.target, (p) => {
    game.aim(p);
    sound.play('page');
    drawChart();
  });
}
$('#sheet').addEventListener('click', (e) => {
  const b = e.target.getBoundingClientRect(),
    k = e.target.clientLeft,
    w = game.chart.toWorld((e.clientX - b.left - k) / (b.width - 2 * k), (e.clientY - b.top - k) / (b.height - 2 * k));
  game.aim(game.chart.nearest(w, game.journey.places) ?? { ...w, id: 'mark', name: 'Your mark', kind: 'mark' });
  sound.play('page');
  drawChart();
});

function start(resume) {
  $('#title').hidden = true;
  hud.show('#hud', true);
  sound.start();
  input.grab();
  if (resume) game.restore(Journey.saved());
  else Journey.forget();
  game.begin(!resume && $('#guided input').checked);
  surface.focus();
}
function setPause(on) {
  paused = on;
  $('#guide').textContent = game.journey.guided ? 'Find my own way' : 'Let the lights guide me';
  hud.show('#pause', on);
  if (!on) {
    input.grab();
    sound.start();
  }
}
$('#begin').onclick = () => start(false);
$('#resume').onclick = () => start(true);
$('#pause').onclick = () => setPause(false);
$('#guide').onclick = () => game.guide(!game.journey.guided); // the click goes on to close the page
surface.addEventListener('mousedown', () => {
  if (game.mode === 'play' && !chartOpen && !input.locked && !shot) input.grab();
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement || game.mode !== 'play') return;
  if (game.putAway())
    input.free = performance.now(); // Esc ended a conversation, not the game
  else if (!document.pointerLockElement && game.mode === 'play' && !chartOpen && $('#ledger').hidden && !shot) setPause(true);
});

/** One frame of world time; everything on screen follows from it. */
function advance(dt) {
  if (game.mode === 'play') {
    if (input.pressed('KeyM', 'Tab') && !paused && game.freeze <= 0) setChart(!chartOpen);
    if (input.pressed('Escape')) chartOpen ? setChart(false) : game.putAway();
    if (input.pressed('KeyN')) sound.mute(!sound.muted);
  }
  const playing = game.mode === 'play' && !chartOpen && !paused && $('#ledger').hidden;
  if (!chartOpen && !paused) {
    game.update(dt, playing);
    hud.tick(dt);
  }
  if (!playing) game.world.lumens.update(dt, game.time, { x: 1e6, y: 0, z: 0 }, 0, game.world.sea);
  input.endFrame();
}
function present(dt) {
  quality.beforeFrame();
  if (!chartOpen) post.render(game.world.scene, camera, game.aiming ? 1 : 0);
  if (game.mode !== 'play' || chartOpen) return;
  hud.update(hudView(game));
  $('#hud').classList.toggle('dim', game.freeze > 0 || Boolean(game.rig.scene));
  const g = game.glass.subject;
  hud.set(
    '#glassnote',
    game.aiming
      ? g
        ? `${game.journey.places[g.place.id].known ? g.place.name : 'Hold steady'}\n${Math.round(g.far)} m${game.journey.places[g.place.id].known ? ', click to make for it' : ''}`
        : 'Find a shape on the horizon'
      : '',
  );
  miniClock -= dt;
  if (miniClock <= 0) {
    miniClock = 0.12;
    game.chart.drawSmall($('#minimap'), chartView(game));
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (now - last) / 1000);
  last = now;
  const dt = Math.min(real, 0.05);
  if (real < 0.5 && !document.hidden) quality.watch(real);
  advance(dt);
  present(dt);
}

async function boot() {
  await Promise.all(['700 20px "Alegreya Sans SC"', '500 20px "Alegreya Sans"', 'italic 500 20px "Alegreya"'].map((f) => document.fonts.load(f)));
  let mark = performance.now();
  for (const [t, note] of game.build())
    if (performance.now() - mark > 30) {
      $('#bar').style.width = `${t * 100}%`;
      $('#loadnote').textContent = note;
      await new Promise((r) => setTimeout(r));
      mark = performance.now();
    }
  quality = new Quality(renderer, post, game.world, resize);
  if (query.has('quality')) quality.set(Number(query.get('quality')));
  $('#resume').hidden = !Journey.saved();
  window.longEbb = { game, advance, present, hud, input, renderer, quality, openChart: setChart };
  if (shot) {
    $('#title').hidden = true;
    await stageShot(shot, game, {
      advance,
      present,
      hud,
      openChart: () => {
        chartOpen = true;
        hud.show('#chart', true);
        drawChart();
      },
    });
    $('#loading').remove();
    document.body.dataset.ready = '1';
    return;
  }
  game.rig.scene = orbitShot(20, 24, 880, 86, 17, 1.05, 50);
  camera.fov = 50;
  advance(0.016);
  present(0);
  $('#loading').classList.add('gone');
  last = performance.now();
  requestAnimationFrame(frame);
}
boot();
