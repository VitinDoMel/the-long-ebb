// The four scenes behind ?shot=: the real world, rules and HUD, played forward from a set moment so the same frame comes out each time.
import { setHour } from './world/atmosphere.js';
import { placeById } from './places.js';
import { roadLines } from './world/terrain.js';

const lightUp = (game, ids) => {
  for (const l of game.world.lighthouses.list)
    if (ids.includes(l.place.id)) {
      Object.assign(game.journey.places[l.place.id], { known: true, lit: true });
      l.lamp.light(true);
    }
  const step = game.journey.step;
  game.world.sea.setStep(step, true);
  game.chart.paint(game.world.sea.level, step);
};
const know = (game, ids) => {
  for (const id of ids) Object.assign(game.journey.places[id], { known: true, found: true });
};
/** A lamp she has found and chosen on the chart. */
const mark = (game, id) => {
  know(game, [id]);
  game.aim(placeById(id));
};
const told = (game, ids) => {
  for (const id of ids) game.journey.folk[id] = 'warned';
};
const wander = (game, pts) => {
  for (const [x, z, r = 330] of pts) game.chart.stamp(x, z, r);
};

const ALL = ['marigold', 'grandmother', 'anchors', 'choir', 'kelpwood', 'hourglass', 'boats', 'minnow', 'pearls', 'undertown'];
const crabAt = (game, travel) => {
  game.world.crab.travel = travel;
  game.world.crab.move(0, true);
};
/** Everything already sailed past, so the chart is inked and no wonder is announced mid-frame. */
const veteran = (game, lit, kept) => {
  game.guide(true); // the guided journey, as chosen on the title page: lights along the course, the task and the way left
  know(game, ALL);
  lightUp(game, lit);
  for (const id of kept) game.journey.places[id].kept = true;
  for (const line of roadLines)
    wander(
      game,
      line.filter((_, i) => i % 12 === 0).map((p) => [p.x, p.z]),
    );
  game.journey.boarded = true;
  game.world.wind.base = 0.35;
  game.world.wind.power = 1;
};
/** Under sail from a point: the wind and the helm are the player's own, only the look direction is held. */
const underSail = (game, { x, z, heading, yaw, pitch = 0.14, zoom = 1, wind, aim }) => {
  const g = game,
    r = g.rig;
  g.skiff.place(x, z, heading);
  g.traveller.riding = true;
  g.traveller.pos.copy(g.skiff.pos);
  r.focus.copy(g.skiff.pos);
  r.zoom = zoom;
  if (wind !== undefined) {
    g.world.wind.base = wind;
    g.world.wind.time = 40;
  }
  mark(g, aim);
  g.input.held.add('KeyW');
  return {
    steps: 110,
    each() {
      r.idle = 0;
      r.yaw = yaw;
      r.pitch = pitch;
      g.skiff.trim = g.skiff.bestTrim(g.world.wind);
    },
    done() {
      mark(g, aim);
    },
  };
};
const onFoot = (game, { x, y, z, heading, yaw, pitch, zoom = 1, aim, run = false, steps = 70 }) => {
  const g = game,
    r = g.rig,
    t = g.traveller;
  t.place(x, z, heading);
  if (y !== undefined) t.pos.y = y;
  r.focus.copy(t.pos);
  r.zoom = zoom;
  mark(g, aim);
  if (run) g.input.held.add('KeyW');
  return {
    steps,
    each() {
      r.yaw = yaw;
      r.pitch = pitch;
    },
    done() {
      mark(g, aim);
    },
  };
};

/** In the air with the wing open, `up` metres over the ground, leaning the way `heading` says. */
const aloft = (game, { x, z, up, heading, yaw, pitch = 0.2, zoom = 1, aim, steps = 80 }) => {
  const plan = onFoot(game, { x, z, heading, yaw, pitch, zoom, aim, steps }),
    t = game.traveller,
    keys = game.input;
  t.pos.y += up;
  t.grounded = false;
  t.air = 1;
  game.rig.focus.copy(t.pos);
  keys.fresh.add('Space');
  keys.held.add('Space');
  return {
    ...plan,
    each() {
      game.rig.yaw = yaw;
      game.rig.pitch = pitch;
      t.heading = heading;
    },
  };
};

/** Fly the racing flock through chosen places of the frame: across and down it, 0..1, and how much of its width a ray fills. */
const flyBy = (game, spots) => {
  const cam = game.camera,
    { rays } = game.world.rays.racers;
  rays.forEach((e, i) => {
    const [across, down, fills, course, turn] = spots[i] ?? [0.5, 0.5, -0.05, 0, 0]; // the rest pass behind the camera
    const tall = Math.tan((cam.fov * Math.PI) / 360),
      far = (10 * e.size) / (fills * 2 * tall * cam.aspect),
      at = cam.localToWorld(cam.position.clone().set((across * 2 - 1) * tall * cam.aspect * far, (1 - down * 2) * tall * far, -far));
    Object.assign(e, { x: at.x, y: at.y, z: at.z, heading: course, turn, climb: 0.1, power: 0.6, fright: 0 });
  });
};

/** `last` has only just woken: the sea is on its way from the old tide to the new one, `gone` 0..1 of the way there. */
const seaRising = (game, last, gone) => {
  const { sea } = game.world,
    was = sea.tide;
  lightUp(game, [last]);
  const step = game.journey.step;
  sea.level = sea.tide = was;
  sea.setStep(step);
  sea.clock = gone;
};

const SCENES = {
  /** Candlewick has just been lit and the sea is on its way in: up the street of Undertown, over the road she came by, towards a keepsake it is about to take. */
  cover(game) {
    setHour(19.9);
    veteran(game, ['penny'], ['marigold', 'grandmother', 'hourglass', 'minnow', 'pearls']);
    seaRising(game, 'candle', 0.65);
    game.journey.lumens = 3;
    told(game, ['tam', 'quill', 'pell', 'bray', 'hob', 'ines']);
    const plan = underSail(game, { x: -88, z: -690, heading: -1.6, yaw: -1.8, wind: 3, zoom: 0.9, pitch: 0.17, aim: 'undertown' });
    return { ...plan, steps: 85 };
  },
  /** The chart with five lamps lit and half the floor drowned: the course to the sixth runs from one end of the world to the other. */
  chart(game, stage) {
    setHour(10);
    veteran(game, ['penny', 'marrow', 'tooth', 'stilt', 'candle'], ['marigold', 'grandmother', 'anchors']);
    crabAt(game, 1050);
    game.journey.crabMet = true;
    game.skiff.place(-60, 790, -2);
    game.traveller.place(-56, 786, -2);
    mark(game, 'far');
    return {
      steps: 4,
      done() {
        stage.openChart();
      },
    };
  },
  /** Four lamps lit, three sky-rays overhead, running down to the new shore with Old Tenement ahead and Old Marrow dark on its hill at the end of the lights. */
  voyage(game) {
    setHour(18.8);
    veteran(game, ['penny', 'tooth', 'stilt', 'candle'], ['marigold', 'grandmother', 'hourglass', 'minnow', 'undertown', 'pearls']);
    game.journey.lumens = 4;
    told(game, ['tam', 'quill', 'pell', 'bray']);
    crabAt(game, 296);
    const plan = underSail(game, { x: 376, z: 268, heading: 0.25, yaw: 0.7, wind: -0.9, zoom: 0.62, pitch: 0.08, aim: 'marrow' });
    return {
      ...plan,
      steps: 112,
      each() {
        plan.each();
        flyBy(game, [
          [0.79, 0.15, 0.11, 0.5, 0.25],
          [0.625, 0.12, 0.085, 0.95, -0.2],
          [0.865, 0.33, 0.055, 0.2, 0.1],
        ]);
      },
    };
  },
  /** Five lamps lit, just after sundown: wing open over the moon bells' stair, three of the seven already rung, and the course running out to the last dark lamp. */
  glide(game) {
    setHour(20.2);
    veteran(game, ['penny', 'stilt', 'far', 'candle', 'marrow'], ALL);
    Object.assign(game.journey, { crabMet: true, bellsMet: true, lumens: 5 });
    told(game, ['tam', 'quill', 'pell', 'bray', 'hob']);
    crabAt(game, 170);
    const { rung, stairs } = game.world.bells,
      stair = stairs[5];
    const plan = aloft(game, {
      x: stair[0].x - 6,
      z: stair[0].z + 9,
      up: 0,
      heading: 6.05,
      yaw: 6.16,
      pitch: 0.12,
      zoom: 0.65,
      aim: 'tooth',
      steps: 50,
    });
    game.traveller.pos.y = stair[4].y + 7;
    return {
      ...plan,
      each() {
        plan.each();
        game.traveller.lean = 0.55; // banked into the turn, the wing shows its cloth
        for (const i of [0, 1, 2]) rung.add(i);
      },
    };
  },
};

export async function stageShot(name, game, stage) {
  game.mode = 'play';
  game.rig.scene = null;
  stage.hud.show('#hud', true);
  game.world.wind.time = 40;
  const scene = SCENES[name] ?? SCENES.cover,
    plan = scene(game, stage) ?? {};
  for (let i = 0; i < (plan.steps ?? 60); i++) {
    plan.each?.(i);
    stage.advance(1 / 60);
  }
  plan.done?.();
  stage.hud.quiet();
  stage.present(1);
  await new Promise((r) => setTimeout(r, 450));
  stage.present(1);
}
export { lightUp, know, wander, placeById, veteran, underSail, onFoot, crabAt, ALL, aloft };
