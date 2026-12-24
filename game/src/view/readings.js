// What the charts and the HUD are told each frame: a plain reading of the game, so that neither has to know its rules.
import { wrapAngle } from '../kit/random.js';

/** Lumens worth pointing at: only while the next lamp still wants oil. */
export const drops = ({ journey: j, led, world, traveller }) =>
  j.lumens < j.cost && !j.done ? world.lumens.nearest(traveller.pos, 3, led ? 340 : 170) : [];

export function chartView(game) {
  const { traveller: t, journey, world, skiff, route, target } = game,
    { crab, bells, wind } = world;
  return {
    places: journey.places,
    route,
    foot: { x: t.pos.x, z: t.pos.z, heading: t.heading },
    skiff: skiff.pos,
    crab: journey.crabMet || Math.hypot(crab.pos.x - t.pos.x, crab.pos.z - t.pos.z) < 260 ? crab.pos : null,
    bells: journey.bellsMet ? bells.foot : null,
    target,
    wind: wind.angle,
    drops: drops(game),
  };
}

export function hudView(game) {
  const { traveller, journey, world, skiff, route, target, rig } = game,
    off = Math.abs(wrapAngle(skiff.heading - world.wind.angle));
  return {
    journey,
    pos: traveller.pos,
    yaw: rig.facing ?? rig.yaw,
    wind: world.wind,
    route,
    sea: world.sea,
    skiff,
    riding: traveller.riding,
    target,
    led: game.led,
    time: game.time,
    crest: game.surge.clock >= 0 && game.surge.clock < 24 ? game.surge.crest(game) : null,
    drops: drops(game),
    point: off > 2.6 ? 'Into the wind: turn away' : off > 1.9 ? 'Close to the wind' : off > 0.7 ? 'Across the wind' : 'Running before it',
  };
}
