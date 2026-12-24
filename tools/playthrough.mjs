// Plays The Long Ebb from the first step to the last lamp using only held keys, the look direction and the rules a player has.
// LAMPS=n stops after n lamps; SNAP=1 saves a picture at each lamp.
import { solveWorks } from './solve-works.mjs';
export default async ({ page, open, snap }) => {
  await open('');
  await page.click('#begin');
  await page.evaluate(() => {
    const { game: g, input, advance } = longEbb;
    window.log = [];
    const DT = 1 / 40;
    // the bot owns the clock: the page's own frame loop is held off
    window.requestAnimationFrame = () => 0;
    const key = (k, on) => (on ? input.held.add(k) : input.held.delete(k)),
      tap = (k) => input.fresh.add(k);
    const clear = () => input.held.clear(),
      wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const note = (m) => window.log.push(`${(g.journey.time / 60).toFixed(1)} min  ${m}`);
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const step = () => {
      const { pos, riding } = g.traveller,
        was = pos.clone();
      advance(DT);
      // nobody on foot covers two metres in a fortieth of a second
      const far = pos.distanceTo(was);
      if (!riding && !g.traveller.riding && far > 2 && !(window.leap > 3)) {
        window.leap = (window.leap ?? 0) + 1;
        note(`LEAP of ${far.toFixed(1)} m from ${spot(was)} to ${spot(pos)}`);
      }
    };
    const spot = (p) => [p.x, p.y, p.z].map((v) => v.toFixed(1)).join(' ');
    window.sailTo = (goal, stop = 24, limit = 200) => {
      const s = g.skiff;
      let t = 0,
        stuck = 0,
        back = 0;
      g.aim(goal);
      // nothing lights the way any more: the robot keeps a course of its own
      if (!g.led) g.route.plot(s.pos, goal, g.world.sea);
      while (flat(s.pos, goal) > stop && t < limit) {
        const r = g.route,
          p = r.points[Math.min(r.points.length - 1, r.passed + 2 + Math.floor(s.speed / 9))] ?? goal,
          want = Math.atan2(p.z - s.pos.z, p.x - s.pos.x),
          off = wrap(want - s.heading);
        const slow = Math.abs(off) > 0.9 && s.speed > 11;
        if (back > 0) {
          back -= DT;
          key('KeyS', true);
          key('KeyW', false);
          key('KeyA', false);
          key('KeyD', true);
        } else {
          key('KeyD', off > 0.05);
          key('KeyA', off < -0.05);
          key('KeyW', !slow);
          key('KeyS', slow);
        }
        step();
        t += DT;
        stuck = s.speed < 0.8 ? stuck + DT : 0;
        if (stuck > 2.5 && back <= 0) {
          back = 1.4;
          stuck = 0;
          window.stucks = (window.stucks ?? 0) + 1;
          if (window.tell) {
            const q = window.GH,
              h = s.heading;
            note(
              `stuck at ${s.pos.x.toFixed(0)},${s.pos.z.toFixed(0)} y ${s.pos.y.toFixed(1)} ground ${q(s.pos.x, s.pos.z).toFixed(1)} ahead ${[2, 4, 8].map((d) => q(s.pos.x + Math.cos(h) * d, s.pos.z + Math.sin(h) * d).toFixed(1))} off ${off.toFixed(2)} fill ${s.fill.toFixed(2)} next ${p.x.toFixed(0)},${p.z.toFixed(0)}`,
            );
          }
        }
        if (g.journey.lumens >= g.journey.cost && window.wantFuel) break;
      }
      clear();
      while (s.along > 2 && t < limit + 9) {
        key('KeyS', true);
        step();
        t += DT;
      }
      clear();
      return { arrived: flat(s.pos, goal) <= stop + 8, t };
    };
    let still = 0,
      tries = 0,
      aside = 0;
    window.walk = (x, z, near = 0.7, limit = 60, run = true) => {
      const t = g.traveller;
      let c = 0;
      key('ShiftLeft', run);
      while (Math.hypot(t.pos.x - x, t.pos.z - z) > near && c < limit) {
        g.rig.yaw = Math.atan2(z - t.pos.z, x - t.pos.x) + ((aside -= DT) > 0 ? (tries % 4 < 2 ? 1.4 : -1.4) : 0);
        key('KeyW', true);
        // what stops a walk is jumped, a railing or a crate; what cannot be jumped is gone round
        if ((still = Math.hypot(t.vel.x, t.vel.z) < 1.2 ? still + DT : 0) > 0.4) {
          still = 0;
          if (++tries % 2) input.fresh.add('Space');
          else aside = 0.6 + (tries % 7) * 0.25;
        }
        step();
        c += DT;
      }
      clear();
      return Math.hypot(t.pos.x - x, t.pos.z - z) <= near;
    };
    // the same hands the machines are tested with
    window.run = (seconds, each) => {
      for (let c = 0; c < seconds; c += DT) {
        if (each?.(c) === false) return c;
        step();
      }
      return seconds;
    };
    window.hold = (...keys) => {
      clear();
      for (const k of keys) key(k, true);
    };
    window.tap = (k) => {
      tap(k);
      step();
    };
    window.toward = (goal) => {
      g.rig.yaw = Math.atan2(goal.z - g.traveller.pos.z, goal.x - g.traveller.pos.x);
    };
    /** From wherever she stands: sweep the horizon with the glass and say what was found. */
    window.look = () => {
      const { places } = g.journey,
        list = g.world.lighthouses.list.filter((l) => l.place.id !== 'home'),
        had = list.filter((l) => places[l.place.id].known).length;
      for (const o of list) {
        if (places[o.place.id].known) continue;
        const p = g.traveller.pos;
        hold('KeyQ');
        run(1.4, () => {
          g.rig.yaw = Math.atan2(o.place.z - p.z, o.place.x - p.x);
          g.rig.pitch = -Math.atan2(o.y + o.place.tall * 0.6 - p.y - 1.6, flat(o.place, p));
        });
      }
      hold();
      const now = list.filter((l) => places[l.place.id].known);
      note(`the glass finds ${now.length - had} more: ${now.map((l) => l.place.id).join(' ')}`);
    };
    window.use = () => {
      tap('KeyE');
      step();
      step();
    };
    window.wait = (sec) => {
      for (let c = 0; c < sec; c += DT) step();
    };
    window.board = () => {
      if (!g.traveller.riding) {
        const s = g.skiff.pos;
        walk(s.x, s.z, 3.2, 40);
        // someone nearer than the skiff is spoken to first, and heard out
        for (let k = 0; k < 12 && (g.talk.on || /^(Warn|Talk to) /.test(g.deed()?.text)); k++) use();
        if (g.deed()?.text !== 'Board the skiff') {
          const from = spot(s);
          tap('KeyR');
          step();
          for (let c = 0; c < 30 && (g.calling || g.whistled); c += DT) step();
          const lay = spot(s);
          // it lies right below the gallery: over the railing first, and then back to it
          if (g.traveller.pos.y > s.y + 4) {
            const { place: p, R } = g.world.lighthouses.list.reduce((a, b) => (flat(a.place, s) < flat(b.place, s) ? a : b)),
              a = Math.atan2(g.traveller.pos.z - p.z, g.traveller.pos.x - p.x);
            walk(p.x + Math.cos(a) * (R + 16), p.z + Math.sin(a) * (R + 16), 2, 20);
          }
          if (!walk(s.x, s.z, 3.2, 40)) note(`whistled: it came from ${from} to ${lay}, she is at ${spot(g.traveller.pos)}`);
        }
        use();
      }
      return g.traveller.riding;
    };
    /** Off the skiff, which first has to be slow enough to be left. */
    window.ashore = () => {
      for (let k = 0; k < 12 && g.traveller.riding; k++) {
        if (g.deed()?.text === 'Step off') use();
        else {
          key('KeyS', true);
          wait(0.5);
          clear();
        }
      }
      if (g.traveller.riding) note(`could not step off at ${spot(g.skiff.pos)}`);
    };
    window.box = (id) => {
      const k = g.world.keepsakes.list.find((q) => q.place.id === id);
      if (!board())
        return note(
          `could not board: she is at ${spot(g.traveller.pos)}, the skiff at ${spot(g.skiff.pos)}, E would: ${g.deed()?.text}, adrift ${g.skiff.adrift}`,
        );
      if (k.place.up) sailTo({ x: window.gang[0][0], z: window.gang[0][1], name: 'gangway', id: 'mark', kind: 'mark' }, 7);
      else sailTo(k.place, 34);
      ashore();
      if (k.place.up) {
        const p = k.place;
        for (const q of window.gang) if (!walk(q[0], q[1], 0.8, 14)) note(`gangway snag, y ${g.traveller.pos.y.toFixed(1)}`);
      }
      walk(k.pos.x, k.pos.z, 2, 60);
      const d = g.deed()?.text;
      use();
      note(`${g.journey.places[id].kept ? 'took' : 'MISSED'} the keepsake at ${k.place.name} (${d}), y ${g.traveller.pos.y.toFixed(1)}`);
    };
    window.fuel = () => {
      const n = g.journey.cost;
      let guard = 0;
      window.wantFuel = true;
      while (g.journey.lumens < n && guard++ < 30) {
        if (!board()) {
          note(`could not board: she is at ${spot(g.traveller.pos)}, the skiff at ${spot(g.skiff.pos)}`);
          break;
        }
        const l = g.world.lumens.list.filter((q) => !q.taken && !q.skip).sort((a, b) => flat(a, g.skiff.pos) - flat(b, g.skiff.pos))[0];
        if (!l) break;
        const was = g.journey.gathered;
        const r = sailTo({ x: l.x, z: l.z, name: 'lumen', id: 'mark', kind: 'mark' }, 4, 90);
        if (g.journey.gathered === was) {
          l.skip = true;
          note(`no luck with lumen ${l.id} after ${r.t.toFixed(0)} s`);
        }
      }
      window.wantFuel = false;
    };
    window.lamp = (id) => {
      const l = g.world.lighthouses.list.find((q) => q.place.id === id),
        p = l.place;
      if (!board()) note(`could not board: she is at ${spot(g.traveller.pos)}, the skiff at ${spot(g.skiff.pos)}`);
      const r = sailTo(p, 22);
      note(`reached ${p.name} by skiff: ${r.arrived} in ${r.t.toFixed(0)} s`);
      ashore();
      const t = g.traveller,
        mid = l.R + 1.2,
        start = l.stairAngle + 0.05,
        at = (a, rad) => [p.x + Math.cos(a) * rad, p.z + Math.sin(a) * rad];
      const climb = () => {
        // walk round the outside to the foot of the stair, then follow it up
        let a = Math.atan2(t.pos.z - p.z, t.pos.x - p.x);
        const out = l.R + 5;
        for (let k = 0; k < 40 && Math.abs(wrap(start - a)) > 0.2; k++) {
          a += Math.sign(wrap(start - a)) * 0.18;
          walk(...at(a, out), 0.9, 6);
        }
        walk(...at(start - 0.12, out), 0.6, 6);
        walk(...at(start, mid), 0.5, 6, false);
        let steps = 0,
          ang = Math.atan2(t.pos.z - p.z, t.pos.x - p.x);
        while (t.pos.y < l.top - 0.25 && steps++ < 260) {
          ang = Math.atan2(t.pos.z - p.z, t.pos.x - p.x) + 0.3;
          walk(...at(ang, mid), 0.55, 1.2);
        }
      };
      const t0 = g.journey.time;
      climb();
      note(
        `climbed to ${t.pos.y.toFixed(1)} of ${l.top.toFixed(1)} in ${(g.journey.time - t0).toFixed(0)} s at ${(t.pos.x - p.x).toFixed(1)},${(t.pos.z - p.z).toFixed(1)}: ${g.deed()?.text}`,
      );
      use();
      wait(1);
      const s0 = g.journey.time,
        o = {};
      for (let k = 0; k < 3 && !g.journey.places[id].lit; k++) {
        // whoever flew off the gallery and missed has the stair to climb again
        if (id !== 'far' && t.pos.y < l.top - 2) climb();
        window.solve[id](g.world.works.get(id), o);
        hold();
        run(1.5, () => !g.journey.places[id].lit);
      }
      note(
        `${p.name} lit: ${g.journey.places[id].lit}, its machine took ${(g.journey.time - s0).toFixed(0)} s ${JSON.stringify(o)}; lumens left ${g.journey.lumens}`,
      );
      wait(9);
      return g.journey.places[id].lit;
    };
  });
  await page.evaluate(solveWorks);
  const done = async (label) => {
    const l = await page.evaluate(() => {
      longEbb.present(1);
      const l = window.log;
      window.log = [];
      return l;
    });
    console.log(l.join('\n'));
    if (process.env.SNAP) await snap(`play-${label}`);
  };
  if (process.env.AGAIN) {
    // the same lamp over and over, the skiff brought in from another side each time: AGAIN=tooth ROUNDS=8 FIRST=0
    const { AGAIN: id, ROUNDS = 8, FIRST = 0 } = process.env;
    for (let k = Number(FIRST); k < Number(FIRST) + Number(ROUNDS); k++) {
      await page.evaluate(
        ([id, k]) => {
          const g = longEbb.game,
            j = g.journey,
            l = g.world.lighthouses.list.find((q) => q.place.id === id),
            a = k * 2.4,
            at = [l.place.x + Math.cos(a) * 60, l.place.z + Math.sin(a) * 60];
          for (const o of g.world.lighthouses.list) if (o !== l && o.place.id !== 'home') j.places[o.place.id].lit = true;
          Object.assign(j.places[id], { lit: false, oiled: false });
          j.lumens = 9;
          g.world.sea.setStep(5, true);
          g.traveller.riding = false;
          g.skiff.place(...at, a + 3.14);
          g.traveller.place(at[0] + 3, at[1]);
          window.leap = 0;
          lamp(id);
        },
        [id, k],
      );
      await done('again');
    }
    return;
  }
  if (process.env.LEGS) {
    await page.evaluate(async () => {
      window.GH = (await import('/src/world/terrain.js')).groundHeight;
      window.PL = (await import('/src/places.js')).PLACES;
      window.tell = true;
      board();
    });
    for (const leg of process.env.LEGS.split(',')) {
      await page.evaluate((leg) => {
        const [a, b] = leg.split('>').map((id) => window.PL.find((p) => p.id === id));
        const g = longEbb.game;
        g.skiff.place(a.x + 26, a.z + 8, Math.atan2(b.z - a.z, b.x - a.x));
        g.traveller.pos.copy(g.skiff.pos);
        const r = sailTo(b, 34, 150);
        window.log.push(`${leg}: ${r.arrived ? 'arrived' : 'NEVER ARRIVED'} in ${r.t.toFixed(0)} s`);
      }, leg);
      await done('leg');
    }
    return;
  }
  if (process.env.TELL)
    await page.evaluate(async () => {
      window.GH = (await import('/src/world/terrain.js')).groundHeight;
      window.tell = true;
    });
  if (process.env.FLOOD) {
    console.log(
      await page.evaluate(async (n) => {
        window.GH = (await import('/src/world/terrain.js')).groundHeight;
        window.tell = true;
        const g = longEbb.game;
        g.world.sea.setStep(6, true);
        board();
        const out = [];
        for (const l of g.world.lumens.list.filter((q) => n.includes(q.id))) {
          g.skiff.place(l.x + 40, l.z + 30, 2.5);
          wait(1);
          const r = sailTo({ x: l.x, z: l.z, name: 'lumen', id: 'mark', kind: 'mark' }, 4, 40);
          out.push(
            `${l.id}: taken ${l.taken} at ${l.x.toFixed(0)},${(l.now ?? 0).toFixed(1)},${l.z.toFixed(0)} skiff ${g.skiff.pos.x.toFixed(0)},${g.skiff.pos.y.toFixed(1)},${g.skiff.pos.z.toFixed(0)} afloat ${g.skiff.afloat} v ${g.skiff.speed.toFixed(1)}`,
          );
        }
        return out.concat(window.log.slice(0, 6)).join('\n');
      }, process.env.FLOOD.split(',').map(Number)),
    );
    return;
  }
  // `REEFS=0,1 SEED=7`: at each of these tides, sail from lamp to lamp for a while and say where the hull was held fast
  if (process.env.REEFS) {
    for (const tide of process.env.REEFS.split(',').map(Number)) {
      await page.evaluate(
        async ([tide, first]) => {
          window.GH = (await import('/src/world/terrain.js')).groundHeight;
          window.tell = true;
          window.stucks = 0;
          const g = longEbb.game,
            all = g.world.lighthouses.list.map((l) => l.place);
          g.world.sea.setStep(tide, true);
          g.traveller.riding = true;
          let seed = first + tide;
          const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          let trips = 0,
            late = 0,
            last = all[0];
          while (trips < 7) {
            const from = all[Math.floor(chance() * all.length)],
              to = all[Math.floor(chance() * all.length)],
              turn = chance() * 6.28;
            if (from === to || from === last) continue;
            last = from;
            g.skiff.place(from.x + Math.cos(turn) * (from.pad + 6), from.z + Math.sin(turn) * (from.pad + 6), turn);
            g.traveller.riding = true;
            trips++;
            if (!sailTo(to, 30, 200).arrived) {
              late++;
              window.log.push(`never came from ${from.name} to ${to.name}, at ${g.skiff.pos.toArray().map(Math.round)}`);
            }
          }
          window.log.push(`tide ${tide}: ${trips} trips, ${window.stucks} times held, ${late} never arrived`);
        },
        [tide, Number(process.env.SEED ?? 7)],
      );
      await done('reefs');
    }
    return;
  }
  // `BELOW=1`: whistled for from every gallery, with the skiff come to lie right under it
  if (process.env.BELOW) {
    await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller;
      for (const l of g.world.lighthouses.list) {
        const [x, z] = [l.place.x + l.rim - 0.8, l.place.z];
        t.riding = false;
        t.place(x, z);
        t.pos.y = l.top + 0.2;
        g.skiff.place(x + 1.5, z, 0);
        wait(0.3);
        window.log.push(`below ${l.place.name}: ${board() ? 'aboard' : 'STUCK'}`);
      }
    });
    await done('below');
    return;
  }
  if (process.env.BOXES) {
    await page.evaluate(() => {
      const p = { x: 95, z: 330 },
        t = 0.62,
        o = (x, z) => [p.x + x * Math.cos(t) + z * Math.sin(t), p.z - x * Math.sin(t) + z * Math.cos(t)];
      window.gang = [o(33.5, 20), o(8, 20), o(5.6, -21.5)];
    });
    for (const id of process.env.BOXES.split(',')) {
      await page.evaluate((id) => {
        longEbb.game.journey.hold = null; // each as if on a tide of its own
        box(id);
      }, id);
      await done(`box-${id}`);
    }
    return;
  }
  const plan = [['penny'], ['marrow'], ['stilt'], ['candle'], ['far'], ['tooth']].slice(0, Number(process.env.LAMPS ?? 6));
  for (const [id] of plan) {
    await page.evaluate((id) => {
      fuel();
      if (!longEbb.game.journey.places[id].known) window.log.push(`${id} IS NOT ON THE CHART`);
      const lit = lamp(id);
      look();
      return lit;
    }, id);
    await done(id);
  }
  if (plan.length === 6) {
    await page.evaluate(() => {
      const g = longEbb.game;
      fuel();
      board();
      const h = { x: 20, z: 862 };
      const r = sailTo({ ...h, name: 'ramp', id: 'mark', kind: 'mark' }, 12);
      window.log.push(`home: ${r.arrived} in ${r.t.toFixed(0)} s`);
      ashore();
      walk(20, 873, 1);
      walk(20, 894, 1.5);
      window.log.push(`at the Mother Lamp: ${g.deed()?.text}`);
      use();
      wait(32);
      window.log.push(
        `done: ${g.journey.done}, ledger shown: ${!document.querySelector('#ledger').hidden}, kept ${g.journey.kept}, lost ${g.journey.lost}, sailed ${(g.skiff.sailed / 1000).toFixed(1)} km, stuck ${window.stucks ?? 0} times, ${(g.journey.time / 60).toFixed(1)} min`,
      );
    });
    await done('end');
  }
};
