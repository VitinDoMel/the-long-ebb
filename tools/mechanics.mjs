// Checks the systems the long playthrough does not reach: `PART=rays|sail|glider|ram|crab|vents|folk|bells|rides|leaving|sound|solid|loose|talk|works|surge|find|ashore|choice|roofs|under|seen|whistle|eye node tools/drive.mjs tools/mechanics.mjs`.
import { solveWorks } from './solve-works.mjs';
export default async ({ page, open, snap }) => {
  const say = (name, ok, more = '') => {
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
    if (!ok) process.exitCode = 1;
  };
  await open('');
  await page.click('#begin');
  await page.waitForTimeout(300);
  await page.evaluate(async () => {
    window.ground = (await import(new URL('./src/world/terrain.js', location.href))).groundHeight;
    const { game: g, input, advance } = longEbb;
    window.requestAnimationFrame = () => 0;
    window.run = (seconds, each) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        if (each?.(t) === false) return t;
        advance(1 / 60);
      }
      return seconds;
    };
    window.hold = (...keys) => {
      input.held.clear();
      for (const k of keys) input.held.add(k);
    };
    window.tap = (key) => {
      input.fresh.add(key);
      advance(1 / 60);
    };
    window.toward = (goal) => {
      g.rig.yaw = Math.atan2(goal.z - g.traveller.pos.z, goal.x - g.traveller.pos.x);
    };
  });
  await page.evaluate(solveWorks);
  // surges are tested by themselves
  await page.evaluate(() => (longEbb.game.surge.wait = 1e9));
  const part = process.env.PART ?? 'crab';
  if (part === 'crab') {
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        c = g.world.crab,
        out = [];
      let where,
        worst = 0,
        low = 1e9,
        high = -1e9;
      const from = c.travel;
      c.move(0, true);
      while (c.travel < from + c.length) {
        c.move(1 / 20);
        c.stomps.length = 0;
        low = Math.min(low, c.pos.y);
        high = Math.max(high, c.pos.y);
        for (const l of c.legs) {
          const reach = l.foot.distanceTo(l.thigh.position);
          if (reach > worst) {
            worst = reach;
            where = [c.pos.x | 0, c.pos.z | 0];
          }
        }
      }
      for (const travel of [60, 318, 700]) {
        g.journey.crabMet = false;
        c.travel = travel;
        c.move(0, true);
        g.traveller.place(c.pos.x + 60, c.pos.z + 40);
        hold('KeyW', 'ShiftLeft');
        let deed;
        const t = run(25, () => {
          toward(c.pos);
          deed = g.deed()?.text;
          return !deed?.includes('bell');
        });
        hold();
        const kept = g.journey.kept;
        tap('KeyE');
        advance2();
        out.push({
          travel,
          t: +t.toFixed(1),
          deed,
          met: g.journey.crabMet,
          gained: g.journey.kept - kept,
          letter: document.querySelector('#letter h2').textContent,
          again: g.deed()?.text ?? null,
        });
      }
      function advance2() {
        longEbb.advance(1 / 60);
      }
      g.journey.crabMet = false;
      g.skiff.place(c.pos.x + 14, c.pos.z + 12, 0);
      g.traveller.riding = true;
      longEbb.advance(1 / 60);
      const aboard = g.deed()?.text;
      tap('KeyE');
      return { out, aboard, metAboard: g.journey.crabMet, round: c.length, worst, where, low, high };
    });
    for (const o of r.out)
      say(`on foot, crab at ${o.travel} m of its walk`, o.met && o.gained === 1 && !o.again?.includes('bell'), JSON.stringify(o));
    say('from the skiff', r.metAboard, r.aboard);
    say(
      'its legs reach the ground all the way round',
      r.worst < 32,
      `${r.round.toFixed(0)} m round, longest reach ${r.worst.toFixed(1)} at ${r.where}, body between ${r.low.toFixed(1)} and ${r.high.toFixed(1)}`,
    );
    await page.evaluate(() => {
      const g = longEbb.game;
      run(1.5, () => {
        g.rig.pitch = -0.1;
      });
      longEbb.present(1);
    });
    await snap('mech-crab');
  }
  if (part === 'vents') {
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller;
      return g.world.vents.list.map((v) => {
        t.riding = false;
        const near = () => Math.hypot(t.pos.x - v.x, t.pos.z - v.z),
          stuck = [];
        let ways = 0;
        for (const [sx, sz] of [
          [22, 0],
          [-22, 0],
          [0, 22],
          [0, -22],
        ]) {
          t.place(v.x + sx, v.z + sz);
          hold('KeyW', 'ShiftLeft');
          run(5, () => {
            toward(v);
            return near() > 3;
          });
          if (near() <= 3.2) ways++;
          else stuck.push([t.pos.x - v.x, t.pos.y - v.y, t.pos.z - v.z].map((q) => +q.toFixed(1)));
        }
        if (near() > 3.2) t.place(v.x, v.z);
        hold('Space');
        tap('Space');
        run(0.3);
        tap('Space');
        let top = 0;
        const rise = run(14, () => {
          top = Math.max(top, t.pos.y - v.y);
        });
        const still = Math.hypot(t.pos.x - v.x, t.pos.z - v.z);
        hold('Space', 'KeyW');
        const x = t.pos.x,
          z = t.pos.z,
          away = run(60, () => {
            g.rig.yaw = 0.3;
            return !t.grounded && !t.swimming;
          });
        hold();
        return {
          at: [v.x, v.z],
          ways,
          stuck,
          top: +top.toFixed(0),
          still: +still.toFixed(1),
          carried: +Math.hypot(t.pos.x - x, t.pos.z - z).toFixed(0),
          away: +away.toFixed(0),
        };
      });
    });
    for (const v of r) say(`vent at ${v.at}`, v.ways >= 2 && v.top > 60 && v.still < 9 && v.carried > 150, JSON.stringify(v));
    await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller,
        v = g.world.vents.list[1];
      t.place(v.x, v.z);
      hold('Space');
      tap('Space');
      run(0.3);
      tap('Space');
      run(6, () => {
        g.rig.yaw = 0.6;
        g.rig.pitch = 0.3;
      });
      longEbb.present(1);
    });
    await snap('mech-vent');
  }
  if (part === 'crab') {
    // a box underfoot answers E before the bell of a crab walking by
    const text = await page.evaluate(() => {
      const g = longEbb.game,
        box = g.world.keepsakes.list.find((k) => k.group.visible);
      g.journey.crabMet = false;
      g.traveller.riding = false;
      g.traveller.pos.copy(box.pos);
      g.world.crab.pos.set(box.pos.x + 9, box.pos.y, box.pos.z);
      const near = g.deed().text;
      g.traveller.pos.x += 5;
      return `${near} / ${g.deed().text}`;
    });
    say('a box comes before the crab', text === "Open the box / Ring Old Tenement's bell", text);
  }
  if (part === 'bells') {
    // at every tide: walk into the first bell and ring all seven with the keys a player has
    for (let tide = 0; tide < 8; tide++) {
      const r = await page.evaluate((tide) => {
        const g = longEbb.game,
          j = g.journey,
          w = g.world,
          t = g.traveller,
          { list, stairs } = w.bells;
        ['penny', 'marrow', 'stilt', 'tooth', 'candle', 'far'].slice(0, tide).forEach((id) => (j.places[id].lit = true));
        j.done = tide === 7;
        w.sea.setStep(tide, true);
        run(0.1); // let the bells hear about the new tide
        const had = j.lumens,
          a = stairs[tide][0],
          b = stairs[tide][1],
          away = Math.atan2(a.z - b.z, a.x - b.x);
        t.place(a.x + Math.cos(away) * 14, a.z + Math.sin(away) * 14);
        const from = { y: t.pos.y, wet: w.sea.level > t.pos.y + 1 };
        let best = 0,
          tries = 0;
        const attempt = () => {
          tries++;
          run(26, () => {
            const rung = w.bells.rung,
              next = list.slice(0, 7).find((_, i) => !rung.has(i));
            best = Math.max(best, rung.size);
            if (!next) return false;
            toward(next.pos);
            const far = Math.hypot(next.pos.x - t.pos.x, next.pos.z - t.pos.z);
            hold(...(far > 1.5 ? ['KeyW', 'ShiftLeft'] : []));
          });
        };
        attempt();
        if (best < 7) attempt();
        const once = j.lumens - had;
        // the last bell lets go: hands off, it carries her to the gallery of a lamp
        hold();
        const f = w.bells.ferry,
          goal =
            f &&
            w.lighthouses.list.reduce((a, b) =>
              Math.hypot(a.place.x - f.to.x, a.place.z - f.to.z) < Math.hypot(b.place.x - f.to.x, b.place.z - f.to.z) ? a : b,
            );
        let clear = 1e9,
          fell = 0;
        const ride = run(110, (s) => {
          if (s > 0.1 && !g.carried && f.t < 0.99) fell++;
          if (s > 4 && f.t < 0.97) clear = Math.min(clear, t.pos.y - Math.max(g.world.sea.level, ground(t.pos.x, t.pos.z)));
          return f.t < 1;
        });
        // and she walks off its edge on to the gallery
        run(6, () => {
          toward(goal.place);
          hold('KeyW');
          return Math.hypot(t.pos.x - goal.place.x, t.pos.z - goal.place.z) > goal.rim - 1.6;
        });
        hold();
        run(0.5);
        const up = +(t.pos.y - goal.top).toFixed(1),
          deed = g.deed()?.text ?? '';
        // left alone, it drifts back to its place in the stair
        t.place(goal.place.x + 70, goal.place.z);
        run(60, () => !!w.bells.ferry);
        const back = !w.bells.ferry && list[f.i].pos.distanceTo(stairs[tide][f.i]) < 1;
        return {
          best,
          tries,
          once,
          wet: from.wet,
          ride: Math.round(ride),
          clear: Math.round(clear),
          fell,
          to: goal.place.name,
          up,
          deed,
          back,
          met: j.bellsMet,
          peals: j.peals.length,
          name: g.hud.last ?? '',
        };
      }, tide);
      say(`tide ${tide}: a whole peal`, r.best === 7 && r.once === 3 && r.met && r.peals === tide + 1, JSON.stringify(r));
      say(
        `tide ${tide}: the last bell carries her to ${r.to}`,
        !r.fell && r.clear > 4 && r.up > -1.3 && r.up < 0.5 && (tide === 7 || /Wake|Pour|needs/.test(r.deed)) && r.back,
      );
    }
    const kept = await page.evaluate(() => {
      const g = longEbb.game;
      g.journey.save(() => g.extra());
      const s = JSON.parse(Object.values(localStorage)[0]);
      return {
        peals: s.peals.length,
        met: s.bellsMet,
        old: (() => {
          const { peals, bellsMet, ...old } = s;
          g.fresh();
          g.restore(old);
          return Array.isArray(g.journey.peals);
        })(),
      };
    });
    say('peals are saved, and saves from before the bells still load', kept.peals === 8 && kept.met && kept.old, JSON.stringify(kept));
    // after a lamp they cross the sky with the tide instead of jumping there
    const move = await page.evaluate(() => {
      const g = longEbb.game,
        w = g.world,
        b = w.bells.list[3];
      w.sea.setStep(2, true);
      run(0.1);
      let fast = 0,
        high = 0,
        was = b.pos.clone();
      w.sea.setStep(3);
      run(27, () => {
        fast = Math.max(fast, was.distanceTo(b.pos) * 60);
        high = Math.max(high, b.pos.y);
        was.copy(b.pos);
      });
      return { fast: Math.round(fast), high: Math.round(high), off: +b.pos.distanceTo(w.bells.stairs[3][3]).toFixed(1) };
    });
    say('they fly to the new shore with the tide', move.fast < 90 && move.high > 0 && move.off < 1, JSON.stringify(move));
  }
  if (part === 'rides') {
    // the last bell to every lamp at every tide (TIDES=0,1,2 picks some): it must arrive, at a lamp still dark, and leave her free to go
    for (const tide of (process.env.TIDES ?? '0,1,2,3,4,5,6,7').split(',').map(Number)) {
      const all = await page.evaluate((tide) => {
        const g = longEbb.game,
          w = g.world,
          t = g.traveller,
          lamps = w.lighthouses.list.filter((l) => l.place.id !== 'home'),
          home = w.lighthouses.list.find((l) => l.place.id === 'home'),
          out = [];
        const ring = (goal) => {
          g.fresh();
          const j = g.journey;
          j.guided = true;
          lamps
            .filter((l) => l !== goal)
            .slice(0, tide)
            .forEach((l) => (j.places[l.place.id].lit = true));
          if (tide > 5) lamps.forEach((l) => (j.places[l.place.id].lit = true));
          j.done = tide === 7;
          j.boarded = true;
          w.sea.setStep(tide, true);
          w.bells.ferry = null;
          run(0.1);
          if (tide < 6) g.aim(goal.place);
          // six rung already, and she comes down on the seventh
          for (let i = 0; i < 6; i++) w.bells.rung.add(i);
          const b = w.bells.list[6].pos;
          t.riding = false;
          t.place(b.x, b.z);
          t.pos.y = b.y;
          t.grounded = t.swimming = false;
          t.vel.set(0, -2, 0);
          g.ringBells();
          return w.bells.ferry;
        };
        const nearest = (p) =>
          w.lighthouses.list.reduce((a, b) => (Math.hypot(a.place.x - p.x, a.place.z - p.z) < Math.hypot(b.place.x - p.x, b.place.z - p.z) ? a : b));
        for (const goal of tide < 6 ? lamps : [home]) {
          hold();
          const f = ring(goal),
            r = { to: goal.place.name, right: !!f && nearest(f.to) === goal, clear: 99, lost: 0 };
          out.push(r);
          if (!f) continue;
          r.s = Math.round(
            run(110, (s) => {
              if (s > 0.1 && f.t < 0.99 && !g.carried) r.lost++;
              if (f.t > 0.15 && f.t < 0.97) r.clear = Math.min(r.clear, Math.round(t.pos.y - Math.max(w.sea.level, ground(t.pos.x, t.pos.z))));
              return f.t < 1;
            }),
          );
          run(6, () => {
            toward(goal.place);
            hold('KeyW');
            return Math.hypot(t.pos.x - goal.place.x, t.pos.z - goal.place.z) > goal.rim - 1.6;
          });
          hold();
          run(0.6);
          r.up = +(t.pos.y - goal.top).toFixed(1);
          r.deed = g.deed()?.text ?? '';
          // whatever she has in her pockets, she can leave: over the railing, down, and the skiff comes
          g.rig.yaw = Math.atan2(t.pos.z - goal.place.z, t.pos.x - goal.place.x);
          // a bell or a mirror may stand in the way: then a step to the side first
          const out0 = g.rig.yaw;
          for (const aside of [0, 1.2, -1.2, 0]) {
            hold('KeyW');
            g.rig.yaw = out0 + aside;
            if (aside) run(0.5);
            g.rig.yaw = Math.atan2(t.pos.z - goal.place.z, t.pos.x - goal.place.x);
            hold('KeyW', 'Space');
            tap('Space');
            run(1.6);
            if (!t.grounded) break;
          }
          run(70, () => !((t.grounded && t.pos.y < goal.top - 5) || t.swimming));
          hold();
          r.down = t.pos.y < goal.top - 5;
          run(0.3);
          // out of reach where it first lay? Then she whistles again from where she stands now, as anyone would
          for (r.calls = 0, r.steps = 0; r.calls < 2 && g.deed()?.text !== 'Board the skiff'; r.calls++) {
            hold();
            tap('KeyR');
            run(0.1);
            run(40, () => !!(g.calling || g.whistled));
            r.steps += +run(12, () => {
              toward(g.skiff.pos);
              hold('KeyW');
              return g.deed()?.text !== 'Board the skiff';
            }).toFixed(1);
          }
          hold();
          r.boat = g.deed()?.text ?? '';
          if (r.boat !== 'Board the skiff')
            r.why = {
              her: t.pos.toArray().map(Math.round),
              skiff: g.skiff.pos.toArray().map(Math.round),
              land: Math.round(ground(t.pos.x, t.pos.z)),
              grounded: t.grounded,
              swimming: t.swimming,
              waiting: !!g.whistled,
              calling: !!g.calling,
            };
        }
        return out;
      }, tide);
      for (const r of all)
        say(
          `tide ${tide}, to ${r.to}`,
          r.right &&
            !r.lost &&
            r.clear > 3 &&
            r.up > -1.5 &&
            r.up < 0.5 &&
            (tide === 7 || r.deed.includes(r.to) || r.deed.includes('Mother Lamp')) &&
            r.down &&
            r.boat === 'Board the skiff',
          JSON.stringify(r),
        );
    }
  }
  if (part === 'ram') {
    // every kind that grows is run at head on, by her and by the skiff; what stops them is judged by the drawn triangles, not by the physics
    const r = await page.evaluate(async () => {
      const THREE = await import(new URL('./vendor/three.module.min.js', location.href)),
        { FIRM } = await import(new URL('./src/world/flora.js', location.href)),
        { pushShapes } = await import(new URL('./src/play/shapes.js', location.href)),
        { pushOut } = await import(new URL('./src/play/solids.js', location.href)),
        g = longEbb.game,
        t = g.traveller,
        s = g.skiff,
        W = g.world,
        ray = new THREE.Raycaster(),
        a = new THREE.Vector3(),
        d = new THREE.Vector3(),
        m = new THREE.Matrix4(),
        kinds = {};
      W.scene.updateMatrixWorld(true);
      W.scene.traverse((o) => o.isInstancedMesh && o.name && (kinds[o.name] ??= []).push(o));
      /** Does the way from p to q, `up` above the feet, go through something drawn in this mesh? */
      const through = (mesh, p, q, up) => {
        a.set(p.x, p.y + up, p.z);
        d.set(q.x - p.x, 0, q.z - p.z);
        ray.near = 0;
        ray.far = d.length();
        if (ray.far < 1e-4) return false;
        ray.set(a, d.normalize());
        return ray.intersectObject(mesh, false).length > 0;
      };
      /** Something else that is solid, or could be kicked, on the way from p to q. */
      const taken = (p, q) => {
        for (let k = 0; k <= 1; k += 0.04) {
          const at = { x: p.x + (q.x - p.x) * k, y: p.y, z: p.z + (q.z - p.z) * k };
          if (pushShapes(at, 1.6, [0.5, 1.1, 1.7], {}) || pushOut(at, 1.6, at.y, at.y + 2, {}, false)) return true;
          for (const b of W.loose.near(at.x, at.z)) if (Math.hypot(b.pos.x - at.x, b.pos.z - at.z) < 2.5 && b.wide > 0.5) return true;
        }
        return false;
      };
      const out = {};
      delete kinds.lantern; // it hangs on a post, over everybody's head
      delete kinds.shell; // shells roll: PART=loose
      for (const [name, meshes] of Object.entries(kinds)) {
        const one = (out[name] = { firm: name in FIRM, foot: 0, footIn: 0, hull: 0, hullIn: 0, slow: 0, felt: 0, where: '' });
        for (const by of ['foot', 'hull']) {
          const ups = by === 'foot' ? [0.7, 1.35] : [1.7],
            back = by === 'foot' ? 6 : 13,
            pace = by === 'foot' ? 7 : 13;
          let tries = 0;
          for (let k = 0; k < 900 && one[by] < 10; k++) {
            const mesh = meshes[(k * 7) % meshes.length];
            mesh.getMatrixAt((k * 5) % mesh.count, m);
            const x = m.elements[12],
              z = m.elements[14],
              turn = k * 2.4,
              from = { x: x - Math.cos(turn) * back, z: z - Math.sin(turn) * back };
            from.y = ground(from.x, from.z);
            const root = ground(x, z);
            // level ground, dry, and something of it at that height in the way
            if (Math.abs(root - from.y) > 0.5 || W.sea.surface(x, z) > root - 0.2 || ++tries > 300) continue;
            const goal = { x: x + Math.cos(turn) * 3, y: from.y, z: z + Math.sin(turn) * 3 };
            if (one.firm ? !ups.some((up) => through(mesh, from, goal, up)) : taken(from, goal)) continue;
            const body = by === 'foot' ? t : s;
            (by === 'foot' ? s : t).place(1e3, 1e3, 0);
            body.place(from.x, from.z, turn);
            body.vel.set(Math.cos(turn) * pace, 0, Math.sin(turn) * pace);
            body.events.length = 0;
            const was = { x: 0, y: 0, z: 0 };
            let inside = false;
            for (let i = 0; i < 100; i++) {
              Object.assign(was, { x: body.pos.x, y: body.pos.y, z: body.pos.z });
              if (by === 'foot') t.update(1 / 60, { x: Math.cos(turn), z: Math.sin(turn), jump: false, hold: true }, W.wind, W.sea, null);
              else s.update(1 / 60, { steer: 0, sheet: true, brake: false, hop: false }, W.wind, W.sea);
              if (one.firm && ups.every((up) => through(mesh, was, body.pos, up))) inside = true;
              if ((body.pos.x - x) * Math.cos(turn) + (body.pos.z - z) * Math.sin(turn) > 2.5) break;
            }
            one[by]++;
            if (inside) {
              one[by + 'In']++;
              one.where ||= [by, x.toFixed(0), z.toFixed(0)].join(' ');
            }
            if (body.events.some((e) => e === 'bump' || e === 'brush')) one.felt++;
            if (!one.firm && (body.pos.x - x) * Math.cos(turn) + (body.pos.z - z) * Math.sin(turn) < 0) one.slow++;
          }
        }
      }
      return out;
    });
    for (const [name, k] of Object.entries(r))
      if (k.firm) say(`${name} stops her and the skiff`, k.foot > 2 && k.hull > 2 && !k.footIn && !k.hullIn && k.felt > 0, JSON.stringify(k));
      else say(`${name} gives way`, k.foot + k.hull > 0 && !k.slow, JSON.stringify(k));
  }
  if (part === 'glider') {
    // she hangs from the wing by her straps and flies it by the bar; it opens, and folds, in time
    const r = await page.evaluate(() => {
      const L = longEbb,
        g = L.game,
        t = g.traveller,
        m = t.model,
        w = m.wing,
        V = m.root.position.constructor,
        a = new V(),
        b = new V(),
        out = { hand: 0, strap: 0, late: 0, swing: 0, fill: [9, 0], opening: [], snaps: 0, folding: 0, left: null };
      g.skiff.place(900, 900, 0);
      const fly = (seconds, keys, each) =>
        run(seconds, () => {
          hold('Space', ...keys);
          each?.();
        });
      t.place(-60, 700);
      t.pos.y += 60;
      t.vel.set(0, -4, 0);
      t.grounded = false;
      g.rig.yaw = 0;
      const play = g.sound.play.bind(g.sound);
      g.sound.play = (name) => (name === 'snap' && out.snaps++, play(name));
      fly(0.7, [], () => out.opening.push(w.open));
      const look = () => {
        t.pos.y = Math.max(t.pos.y, ground(t.pos.x, t.pos.z) + 40);
        m.root.updateMatrixWorld(true);
        [m.armL, m.armR].forEach((arm, i) => {
          arm.b.localToWorld(a.set(0, -0.3, 0));
          m.root.localToWorld(w.grip(i, b));
          out.hand = Math.max(out.hand, a.distanceTo(b));
        });
        for (const s of w.straps) out.strap = Math.max(out.strap, s.scale.y);
        out.late = Math.max(out.late, Math.abs(w.bank - m.sway.roll));
        out.fill = [Math.min(out.fill[0], w.fill), Math.max(out.fill[1], w.fill)];
      };
      fly(0.4, ['KeyW'], look);
      for (const keys of [['KeyA'], ['KeyD'], ['KeyW', 'KeyA'], ['KeyD'], ['KeyS'], ['KeyW']]) fly(1.5, keys, look);
      // the turn is over: she still swings
      fly(1, ['KeyD']);
      let was = m.sway.roll,
        dir = 0;
      fly(3, ['KeyW'], () => {
        const d = Math.sign(m.sway.roll - was);
        if (d && d !== dir) out.swing++;
        dir = d || dir;
        was = m.sway.roll;
      });
      hold();
      run(0.6, () => {
        if (w.frame.visible) out.folding++;
      });
      t.place(-60, 700);
      run(1.2);
      m.root.updateMatrixWorld(true);
      out.left = { wing: w.frame.visible, straps: w.straps.some((s) => s.visible), tilt: Math.abs(m.hips.rotation.x) + Math.abs(m.hips.rotation.z) };
      return out;
    });
    const steps = r.opening.filter((v) => v > 0 && v < 1).length;
    say('the wing takes its time to open, and cracks once', steps > 15 && steps < 40 && r.snaps === 1, `${steps} frames, ${r.snaps} snap`);
    say('both hands stay on the bar', r.hand < 0.02, `off by ${r.hand.toFixed(3)} m at worst`);
    say('she hangs from four straps', r.strap > 0.3 && r.strap < 1.3, `longest ${r.strap.toFixed(2)} m`);
    say('her body follows the wing late, and swings on', r.late > 0.1 && r.swing >= 3, `${r.late.toFixed(2)} rad behind, ${r.swing} swings`);
    say('the cloth breathes', r.fill[1] - r.fill[0] > 0.05 && r.fill[0] > 0.4, r.fill.map((v) => v.toFixed(2)).join('..'));
    say(
      'it folds away in motion and leaves her upright',
      r.folding > 8 && !r.left.wing && !r.left.straps && r.left.tilt < 0.01,
      `${r.folding} frames ${JSON.stringify(r.left)}`,
    );
  }
  if (part === 'sail') {
    // the sheet in the player's hands: two keys or the wheel, what a good trim is worth, and that a bad one leaves nobody stuck
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        s = g.skiff,
        w = g.world.wind,
        out = { events: [], hints: [] };
      window.handsOff = true;
      s.company = () => [];
      const feel = g.feel.bind(g),
        hint = g.hud.hint.bind(g.hud);
      g.feel = (e, on) => (on === s && out.events.push(e), feel(e, on));
      g.hud.hint = (text, long) => (out.hints.push(text), hint(text, long));
      /** Sail one bearing off the wind for some seconds; the mean pull and speed of the second half. */
      const leg = (off, { byHand = true, trim, robot = false, keys = ['KeyW'], seconds = 9 } = {}) => {
        s.byHand = byHand;
        window.handsOff = !robot;
        w.time = 40;
        s.place(-60, 640, w.angle + off);
        s.fill = 0;
        if (trim !== undefined) s.trim = trim;
        g.traveller.riding = true;
        let far = 0;
        run(seconds, (t) => {
          hold(...keys);
          s.heading = w.angle + off;
          s.pos.x = -60;
          s.pos.z = 640;
          s.song = 0;
          if (t > seconds / 2) far += s.speed / (seconds * 30);
        });
        return far;
      };
      out.legs = [0.2, 0.9, 1.6, 2.3].map((off) => ({
        off,
        self: leg(off, { byHand: false }),
        good: leg(off, { robot: true }),
        tight: leg(off, { trim: 0.12 }),
        wide: leg(off, { trim: 1.25 }),
      }));
      // each key moves the boom its own way, and the wheel does too, without moving the eye
      const by = (keys, wheel, seconds = 0.3) => {
        leg(1.6, { trim: 0.9, seconds: 0.1 });
        const was = s.trim,
          zoom = g.rig.zoom;
        run(seconds, (t) => {
          hold('KeyW', ...keys);
          if (t === 0) longEbb.input.wheel = wheel;
        });
        return [s.trim - was, g.rig.zoom - zoom];
      };
      out.in = by(['KeyZ'], 0)[0];
      out.let = by(['KeyX'], 0)[0];
      out.wheelIn = by([], 1);
      out.wheelOut = by([], -1);
      out.shift = by(['ShiftLeft'], 1);
      // flogging, then hauled to the mark: it cracks full, once
      out.events.length = 0;
      g.trimmed = g.told = g.slack = 0;
      out.hints.length = 0;
      leg(1.6, { trim: 1.25, seconds: 4 });
      out.flogs = out.events.filter((e) => e === 'flog').length;
      out.told = [...out.hints];
      out.events.length = 0;
      window.handsOff = false;
      run(3, () => {
        hold('KeyW');
        s.heading = w.angle + 1.6;
      });
      out.full = out.events.filter((e) => e === 'full').length;
      longEbb.present();
      out.dial = { shown: !document.querySelector('#dial').hidden, full: document.querySelector('#dial').classList.contains('full') };
      s.byHand = false;
      run(0.2);
      longEbb.present();
      out.selfDial = !document.querySelector('#dial').hidden;
      // let go of the sheet and the helm wanders: a small turn needs no hand on it
      leg(1.6, { robot: true, seconds: 3 });
      window.handsOff = true;
      run(4, (t) => {
        hold('KeyW');
        s.heading = w.angle + 1.6 - t * 0.08;
      });
      out.kept = s.fit;
      return out;
    });
    for (const l of r.legs) {
      const n = Object.fromEntries(Object.entries(l).map(([k, v]) => [k, +v.toFixed(1)]));
      say(`${n.off} off the wind: trimmed well by hand beats the sail that trims itself`, l.good > l.self * 1.04, JSON.stringify(n));
      say(
        `${n.off} off the wind: trimmed badly it still sails, slower`,
        Math.min(l.tight, l.wide) > 8.5 && Math.min(l.tight, l.wide) < l.self * 0.85,
      );
    }
    say('Z hauls in, X lets out', r.in < -0.2 && r.let > 0.2, `${r.in.toFixed(2)} ${r.let.toFixed(2)}`);
    say(
      'the wheel does the same and leaves the eye alone',
      r.wheelIn[0] < -0.05 && r.wheelOut[0] > 0.05 && r.wheelIn[1] === 0,
      JSON.stringify([r.wheelIn, r.wheelOut]),
    );
    say('Shift and wheel move the eye and leave the sheet', Math.abs(r.shift[0]) < 0.05 && r.shift[1] > 0.05, JSON.stringify(r.shift));
    say(
      'a sail let out too far flogs, and she is told what to do',
      r.flogs > 5 && r.told.length === 1 && /haul it in/.test(r.told[0]),
      `${r.flogs} ${r.told}`,
    );
    say('hauled to the mark it cracks full, once', r.full === 1, String(r.full));
    say('the dial says so, and is gone when the sail trims itself', r.dial.shown && r.dial.full && !r.selfDial, JSON.stringify(r.dial));
    say('small turns of the helm need no hand on the sheet', r.kept > 0.9, r.kept.toFixed(2));
  }
  if (part === 'rays') {
    // the flying things fly each for itself: both ways round, at their own paces, clear of the ground, the walls and her
    const r = await page.evaluate(async () => {
      const { pushShapes } = await import('/src/play/shapes.js'),
        { groundHeight } = await import('/src/world/terrain.js');
      const g = longEbb.game,
        { rays, sea } = g.world,
        away = { x: 1e5, y: 0, z: 0 },
        out = { left: 0, right: 0, wall: 0, wing: 0, n: 0, low: 1e9, slow: 1e9, fast: 0 };
      let gliding = 0;
      for (let i = 0; i < 9000; i++) {
        rays.update(1 / 60, away, null, sea);
        if (i % 20) continue;
        for (const e of rays.each) {
          out.n++;
          if (e.turn > 0.05) out.right++;
          if (e.turn < -0.05) out.left++;
          if (e.power < 0.2) gliding++;
          if (pushShapes(e, 2.5, [0], {})) out.wall++;
          if (e.flock.rays.some((m) => m !== e && Math.hypot(m.x - e.x, (m.y - e.y) * 2.5, m.z - e.z) < (e.size + m.size) * 4.2)) out.wing++;
          out.low = Math.min(out.low, e.y - Math.max(groundHeight(e.x, e.z), sea.level));
          out.slow = Math.min(out.slow, e.speed);
          out.fast = Math.max(out.fast, e.speed);
        }
      }
      out.gliding = gliding / out.n;
      // stood in the way of one: it goes round her
      const e = rays.each[0],
        her = { x: e.x + Math.cos(e.heading) * 14, y: e.y, z: e.z + Math.sin(e.heading) * 14 };
      for (let i = 0; i < 240; i++) rays.update(1 / 60, her, null, sea);
      out.fled = Math.hypot(e.x - her.x, e.y - her.y, e.z - her.z);
      return out;
    });
    const share = (k) => r[k] / r.n;
    say('rays turn both ways, each in its own time', Math.min(share('left'), share('right')) > 0.25, `${r.left} left, ${r.right} right of ${r.n}`);
    say('they beat and glide by turns', r.gliding > 0.2 && r.gliding < 0.8, `gliding ${(r.gliding * 100).toFixed(0)}% of the time`);
    say('they keep off ground, walls and one another', r.low > 3 && share('wall') < 0.003 && share('wing') < 0.02, JSON.stringify(r));
    say('one that meets her turns away', r.fled > 18, `${r.fled.toFixed(0)} m off after four seconds`);
  }
  if (part === 'leaving') {
    // what a player does on the way from one lamp to the next: jump the railing with Space held, whistle, run along the lights
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        j = g.journey,
        w = g.world,
        t = g.traveller,
        out = { glide: [], whistle: [], lights: [] };
      j.guided = true;
      j.places.penny.lit = true;
      for (const l of w.lighthouses.list) {
        t.riding = false;
        t.place(l.place.x + l.rim - 1, l.place.z);
        t.pos.y = l.top + 0.2;
        run(0.2);
        g.rig.yaw = 0;
        hold('KeyW', 'Space');
        tap('Space');
        let opened = 0,
          fastest = 0;
        const s = run(40, () => {
          opened ||= t.gliding ? t.pos.y : 0;
          fastest = Math.min(fastest, t.vel.y);
          return !t.grounded && !t.swimming;
        });
        hold();
        out.glide.push({
          from: l.place.name,
          s: +s.toFixed(1),
          opened: !!opened,
          fastest: +fastest.toFixed(1),
          far: Math.round(Math.hypot(t.pos.x - l.place.x, t.pos.z - l.place.z)),
        });
      }
      // a jump on level ground must not open it
      t.place(20, 850);
      hold('Space');
      tap('Space');
      let flat = false;
      run(1.2, () => void (flat ||= t.gliding));
      hold();
      out.flat = flat;
      for (const [x, z, to] of [
        [-300, 480, 'stilt'],
        [-600, 300, 'candle'],
        [-380, -430, 'far'],
        [420, -640, 'tooth'],
        [700, 60, 'marrow'],
        [30, 860, 'marrow'],
        [-213, -747, 'far'], // the slope over Undertown
      ]) {
        t.place(x, z);
        g.skiff.place(x + 200, z, 0);
        g.aim(w.lighthouses.list.find((l) => l.place.id === to).place);
        g.rig.yaw = g.route.heading(t.pos) + 0.6;
        run(0.3);
        tap('KeyR');
        run(30, () => !!(g.calling || g.whistled));
        run(4); // long enough to see whether it slides away
        const s = g.skiff,
          a = Math.atan2(s.pos.z - t.pos.z, s.pos.x - t.pos.x);
        out.whistle.push({
          at: [x, z].join(' '),
          far: +Math.hypot(s.pos.x - t.pos.x, s.pos.z - t.pos.z).toFixed(1),
          deed: g.deed()?.text,
          front: Math.cos(a - g.rig.yaw) > 0,
          turn: +Math.abs(Math.atan2(Math.sin(s.heading - g.route.heading(t.pos)), Math.cos(s.heading - g.route.heading(t.pos)))).toFixed(1),
          wind: +Math.abs(Math.atan2(Math.sin(s.heading - w.wind.angle), Math.cos(s.heading - w.wind.angle))).toFixed(1),
        });
      }
      // whistled for in full glide, it comes to where she lands
      const high = w.lighthouses.list.find((l) => l.place.id === 'far');
      t.place(high.place.x + high.rim - 1, high.place.z);
      t.pos.y = high.top + 0.2;
      run(0.2);
      g.rig.yaw = 0.9;
      hold('KeyW', 'Space');
      tap('Space');
      run(14);
      tap('KeyR');
      hold('KeyW', 'Space');
      run(60, () => !t.grounded && !t.swimming);
      hold();
      run(0.1);
      run(30, () => !!(g.calling || g.whistled));
      out.air = { far: +Math.hypot(g.skiff.pos.x - t.pos.x, g.skiff.pos.z - t.pos.z).toFixed(1), deed: g.deed()?.text };
      // E pressed as she walks out of reach still answers what the screen offered; half a second later it does not
      out.edge = [0, 0.5].map((late) => {
        t.riding = false;
        t.place(20, 850);
        g.skiff.place(20, 854, 0);
        run(0.5);
        g.rig.yaw = -Math.PI / 2;
        hold('KeyW');
        const offered = g.deed()?.text;
        run(5, () => g.deed()?.text === 'Board the skiff');
        run(late);
        tap('KeyE');
        hold();
        return { offered, late, aboard: t.riding };
      });
      t.riding = false;
      // the Mother Lamp's ramp, climbed askew: the railing holds a walker and lets a jump over
      const mother = w.lighthouses.list.find((l) => l.place.id === 'home');
      out.ramp = [-0.5, 0.5].map((off) => {
        t.riding = false;
        t.place(mother.place.x, mother.place.z - 28.5);
        t.pos.y = mother.y + 1;
        run(0.3);
        g.rig.yaw = Math.PI / 2 + off;
        hold('KeyW', 'ShiftLeft');
        run(6, () => t.pos.y < mother.top - 0.2);
        hold();
        const up = +(t.pos.y - mother.top).toFixed(1);
        g.rig.yaw = Math.PI / 2;
        hold('KeyW');
        run(2, () => t.pos.z < mother.place.z - 4);
        hold();
        const roof = t.pos.z > mother.place.z - 6 && t.pos.y > mother.top - 0.1;
        t.place(mother.place.x, mother.place.z - 18);
        t.pos.y = mother.y + 7;
        run(0.5);
        g.rig.yaw = Math.PI / 2 + Math.sign(off) * 1.57;
        hold('KeyW');
        run(1);
        const held = t.pos.y > mother.y + 4;
        tap('Space');
        run(1.6);
        hold();
        run(1);
        return { off, up, roof, held, out: t.pos.y < mother.y + 4 };
      });
      // along the road between two lamps, steering for the next lights
      for (const [from, to] of [
        ['candle', 'far'],
        ['far', 'tooth'],
      ]) {
        const at = (id) => w.lighthouses.list.find((l) => l.place.id === id).place,
          a = at(from);
        j.shaken = 0;
        const had = j.lumens;
        t.riding = false;
        t.place(a.x + 40, a.z + 20);
        g.aim(at(to));
        g.skiff.place(t.pos.x, t.pos.z, g.route.heading(t.pos));
        t.riding = true;
        let longest = 0,
          song = 0;
        const s = run(80, () => {
          const p = g.route.points[Math.min(g.route.points.length - 1, g.route.passed + 3)],
            d = Math.atan2(
              Math.sin(Math.atan2(p.z - g.skiff.pos.z, p.x - g.skiff.pos.x) - g.skiff.heading),
              Math.cos(Math.atan2(p.z - g.skiff.pos.z, p.x - g.skiff.pos.x) - g.skiff.heading),
            );
          hold('KeyW', ...(d > 0.08 ? ['KeyD'] : d < -0.08 ? ['KeyA'] : []));
          longest = Math.max(longest, g.route.run);
          song = Math.max(song, g.skiff.song);
          return g.route.left() > 90;
        });
        hold();
        out.lights.push({ road: `${from} to ${to}`, s: Math.round(s), longest, song: +song.toFixed(2), shaken: j.shaken, got: j.lumens - had });
      }
      return out;
    });
    for (const o of r.glide) say(`Space held off ${o.from}`, o.opened && o.fastest > -13, JSON.stringify(o));
    say('a jump on level ground leaves the wing shut', !r.flat);
    for (const o of r.whistle)
      // the bow is chosen 2.1 off the wind when she calls, and the wind veers a little on the way; dead into it begins at 2.6
      say(`whistle at ${o.at}`, o.deed === 'Board the skiff' && o.front && o.wind < 2.5 && (o.turn < 0.2 || o.wind > 1.8), JSON.stringify(o));
    say('whistled for in the air, it waits for the landing', r.air.deed === 'Board the skiff', JSON.stringify(r.air));
    say('a press answers what the screen has just offered', r.edge[0].offered && r.edge[0].aboard && !r.edge[1].aboard, JSON.stringify(r.edge));
    for (const o of r.ramp) say('the ramp keeps her on, climbed askew', o.up > -0.5 && o.roof && o.held && o.out, JSON.stringify(o));
    for (const o of r.lights) say(`the lights sing, ${o.road}`, o.shaken === 2 && o.got >= 2, JSON.stringify(o));
  }
  if (part === 'folk') {
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        w = g.world.folk,
        t = g.traveller,
        out = [];
      for (const one of w.list) {
        t.riding = false;
        const p = one.root.position;
        // from the open side, not off somebody's roof
        for (const [x, z] of [
          [9, 7],
          [-9, 7],
          [9, -7],
          [-9, -7],
        ]) {
          t.place(p.x + x, p.z + z);
          if (Math.abs(t.pos.y - ground(t.pos.x, t.pos.z)) < 1) break;
        }
        hold('KeyW');
        const s = run(8, () => {
          toward(p);
          return !g.deed()?.text.includes(one.name);
        });
        hold();
        const deed = g.deed()?.text,
          before = g.journey.lumens;
        if (one.id !== 'hob') tap('KeyE');
        out.push({
          id: one.id,
          s: +s.toFixed(1),
          deed,
          paid: g.journey.lumens - before,
          y: +p.y.toFixed(1),
          state: g.journey.folk[one.id],
          shows: g.journey.places[one.shows].known,
        });
      }
      t.place(20, 860);
      run(1);
      const home = w.list.filter((o) => !o.away).map((o) => o.id);
      g.world.sea.setStep(6, true);
      run(1);
      const hob = g.journey.folk.hob;
      const porch = w.list.map((o) => {
        t.place(o.root.position.x + 2, o.root.position.z - 1.5);
        run(0.3);
        return [o.id, g.deed()?.text, +(o.root.position.y - g.world.sea.level).toFixed(1)].join(' ');
      });
      t.place(20, 868);
      run(1, () => {
        g.rig.yaw = 1.57;
        g.rig.pitch = 0.1;
      });
      longEbb.present(1);
      return { out, home, hob, porch, warned: g.journey.warned };
    });
    for (const o of r.out) say(o.id, o.id === 'hob' ? !o.state : o.paid === 1 && o.state === 'warned' && o.shows, JSON.stringify(o));
    say('the warned walk home', r.home.length === 5, r.home.join(' '));
    say('the one left untold gets wet', r.hob === 'wet' && r.warned === 5);
    say(
      'all six can be talked to at home',
      r.porch.every((s) => s.includes('Talk to')),
      r.porch.join(' | '),
    );
    await snap('mech-folk');
  }
  if (part === 'solid') {
    const r = await page.evaluate(async () => {
      const g = longEbb.game,
        t = g.traveller,
        { place: HOME } = g.world.lighthouses.list.find((l) => l.place.id === 'home'),
        { floorAt } = await import(new URL('./src/play/solids.js', location.href)),
        { ceilingAt, topAt } = await import(new URL('./src/play/shapes.js', location.href)),
        bad = { under: [], over: [], rail: [], jump: [], lane: [] },
        count = { under: 0, over: 0, rail: 0, jump: 0, lane: 0 };
      // only her own step is run, not the whole world's: there are thousands of these
      const go = (seconds, a, each, leap = -1) => {
        for (let k = 0; k < seconds * 60; k++) {
          each?.(k / 60);
          t.update(
            1 / 60,
            { x: a === null ? 0 : Math.cos(a), z: a === null ? 0 : Math.sin(a), jump: k === leap, hold: false },
            g.world.wind,
            g.world.sea,
            null,
          );
        }
      };
      g.skiff.place(900, 900, 0);
      const put = (x, y, z, vy = 0) => {
        t.place(x, z);
        t.pos.y = y;
        t.vel.set(0, vy, 0);
        t.grounded = !vy;
        t.air = 1;
        t.gliding = false;
      };
      const mark = (kind, ok, what) => {
        count[kind]++;
        if (!ok) bad[kind].push(what.map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(' '));
      };
      // every place something hangs overhead that can be jumped at from below
      const under = (x, z, low, high, name) => {
        for (let y = low; y < high;) {
          const up = ceilingAt(x, z, y, high);
          if (up === null) return;
          const top = topAt(x, z, up + 2.2, up - 0.1) ?? up;
          if (up - Math.max(ground(x, z), floorAt(x, z, up - 0.3, 0)) > 2.1 && top - up < 1.6) {
            put(x, up - 1.95, z, 8.6);
            let through = 0;
            go(0.9, null, (s) => {
              if (s > 0.05 && ceilingAt(t.pos.x, t.pos.z, t.pos.y + 0.7, t.pos.y + 1.68) !== null) through++;
            });
            mark('under', !through && t.pos.y < up - 1.2, [name, x, z, 'under', up, 'inside', through, 'ended', t.pos.y]);
            // and from above the same floor bears her
            if (floorAt(x, z, top + 0.4, 0) > top - 0.3) {
              put(x, top + 1.7, z, -2);
              go(0.9, null);
              mark('over', t.pos.y > top - 0.4 || Math.hypot(t.pos.x - x, t.pos.z - z) > 0.6, [name, x, z, 'over', top, 'ended', t.pos.y]);
            }
          }
          y = Math.max(top, up) + 0.3;
        }
      };
      const { lighthouses } = g.world;
      for (const l of lighthouses.list) {
        const { x, z } = l.place,
          mother = l.place === HOME;
        for (let k = 0; k < 24; k++)
          for (const r of mother ? [10.6] : [l.R + 0.7, l.R + 1.2, l.R + 1.7, l.rim - 0.7]) {
            const a = (k / 24) * 6.283;
            under(x + Math.cos(a) * r, z + Math.sin(a) * r, l.y + 0.2, l.top + 1.2, l.place.id);
          }
        if (mother) for (let d = 12; d < 28; d += 2) for (const e of [-1.2, 0, 1.2]) under(x + e, z - d, l.y + 0.2, l.top + 1, 'ramp');
      }
      const pier = (d) => [HOME.x + 40 + Math.sin(0.55) * d, HOME.z - 40 - Math.cos(0.55) * d];
      for (let d = 4; d < 50; d += 3) under(...pier(d), ground(...pier(d)) + 0.2, ground(HOME.x, HOME.z) + 2, 'pier');
      const m = g.world.keepsakes.list.find((k) => k.place.id === 'marigold').place,
        my = ground(m.x, m.z);
      for (let i = -9; i <= 9; i++) for (let j = -12; j <= 12; j++) under(m.x + i * 2.6, m.z + j * 2.6, my + 0.3, my + 21, 'marigold');
      // railings: a walk at them is stopped, a jump goes over
      const lean = (x, y, z, a, kind, passed, leap, name) => {
        put(x, y, z);
        go(0.1, null);
        go(1.6, a, null, leap ? 7 : -1);
        mark(kind, passed(t.pos) === leap, [name, a, 'at', t.pos.x - x, t.pos.y - y, t.pos.z - z]);
      };
      for (const l of lighthouses.list) {
        if (l.place === HOME) continue;
        const { x, z } = l.place;
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * 6.283,
            off = Math.abs(Math.atan2(Math.sin(a - l.open.middle), Math.cos(a - l.open.middle)));
          if (off < l.open.half + 0.25) continue;
          const at = [x + Math.cos(a) * (l.rim - 1), l.top, z + Math.sin(a) * (l.rim - 1), a],
            out = (p) => Math.hypot(p.x - x, p.z - z) > l.rim + 0.1 || p.y < l.top - 1;
          lean(...at, 'rail', out, false, l.place.id);
          lean(...at, 'jump', out, true, l.place.id);
        }
        // the stair's outer rail, all the way up
        for (let h = 2; h < l.top - l.y - 1.5; h += 1.6) {
          const a = l.stairAngle + (h / 6.4) * 6.283,
            r = l.R + 1.2;
          lean(
            x + Math.cos(a) * r,
            floorAt(x + Math.cos(a) * r, z + Math.sin(a) * r, l.y + h, 0.6),
            z + Math.sin(a) * r,
            a,
            'lane',
            (p) => Math.hypot(p.x - x, p.z - z) > l.R + 2.5,
            false,
            `${l.place.id} stair ${h.toFixed(1)}`,
          );
        }
      }
      for (let d = 4; d < 48; d += 6)
        for (const side of [-1, 1]) {
          const [x, z] = pier(d),
            a = Math.atan2(Math.sin(0.55), Math.cos(0.55)) + (side > 0 ? 0 : Math.PI),
            y = floorAt(x, z, 1e4, 0),
            off = (p) => p.y < y - 0.8;
          if (y - ground(x, z) < 1.8) continue;
          lean(x, y, z, a, 'rail', off, false, `pier ${d}`);
        }
      return { bad, count };
    });
    for (const [kind, what] of Object.entries({
      under: 'no floor or stair lets her through from below',
      over: 'and each bears her from above',
      rail: 'railings stop a walk',
      jump: 'and a jump clears them',
      lane: 'the stairs keep her in',
    }))
      say(
        what,
        !r.bad[kind].length && r.count[kind] > 10,
        `${r.count[kind] - r.bad[kind].length}/${r.count[kind]} ${r.bad[kind].slice(0, 6).join(' | ')}`,
      );
  }
  if (part === 'talk') {
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller,
        { bask } = g.world.keepsakes,
        box = document.querySelector('#letter'),
        words = () => (box.hidden ? null : box.querySelector('p').textContent),
        out = {},
        walkTo = (p, near) => {
          hold('KeyW');
          run(9, () => {
            toward(p);
            return t.pos.distanceTo(p) > near;
          });
          hold();
          run(0.3);
        },
        away = (p, far) => {
          hold('KeyW');
          run(9, () => {
            g.rig.yaw = Math.atan2(t.pos.z - p.z, t.pos.x - p.x);
            return t.pos.distanceTo(p) < far;
          });
          hold();
        };
      g.skiff.place(900, 900, 0);
      const talk = (one, name) => {
        const p = one.position;
        t.place(p.x + 5, p.z - 4);
        walkTo(p, 2.6);
        const o = { deed: g.deed()?.text, pages: [] };
        tap('KeyE');
        for (let k = 0; k < 40; k++) {
          const w = words();
          if (w && w !== o.pages.at(-1)) o.pages.push(w);
          if (k === 0) o.keys = box.querySelector('div').textContent;
          tap('KeyE');
        }
        o.closed = box.hidden;
        o.twice = new Set(o.pages).size !== o.pages.length;
        o.quiet = !g.deed();
        away(p, 9);
        walkTo(p, 2.6);
        o.offered = g.deed()?.text;
        tap('KeyE');
        o.later = words();
        // Esc
        tap('Escape');
        o.esc = box.hidden && g.mode === 'play' && document.querySelector('#pause').hidden;
        // and walking off
        away(p, 9);
        walkTo(p, 2.6);
        tap('KeyE');
        o.third = words();
        away(p, 6);
        run(0.05);
        o.left = box.hidden;
        for (let k = 0; k < 9; k++) {
          away(p, 9);
          walkTo(p, 2.6);
          tap('KeyE');
          o.last = words();
          if (!o.last) break;
          tap('Escape');
        }
        out[name] = o;
      };
      talk(bask, 'bask');
      talk(g.world.folk.list[2].root, 'bray');
      // in a browser Esc also lets the mouse go: that must not pause a game that was only being talked in
      t.place(bask.position.x + 9, bask.position.z - 3);
      walkTo(bask.position, 2.6);
      g.journey.said.bask = 1;
      tap('KeyE');
      const lost = () => document.dispatchEvent(new Event('pointerlockchange')),
        paused = () => !document.querySelector('#pause').hidden;
      out.lock = [!box.hidden];
      lost();
      out.lock.push(box.hidden, !paused());
      lost();
      out.lock.push(paused());
      document.querySelector('#resume').click();
      // a keepsake's letter is put away with Esc too
      const k = g.world.keepsakes.list[2];
      g.openBox(k.place);
      run(0.1);
      out.letter = !box.hidden;
      tap('Escape');
      out.put = box.hidden;
      return out;
    });
    for (const o of [r.bask, r.bray]) {
      say(
        'E turns the pages to the end',
        o.pages.length >= 2 && !o.twice && o.closed && o.quiet,
        JSON.stringify(o.pages.map((p) => p.length)) + o.keys,
      );
      say(
        'later there is something else to say, and it is short',
        o.later && !o.pages.includes(o.later) && o.later.length < 100,
        `${o.offered}: ${o.later}`,
      );
      say('Esc ends it at once, without a pause', o.esc);
      say('so does walking away', (!o.third || o.left) && o.third !== o.later, String(o.third));
      say('and it runs out in the end', o.last === null, String(o.last));
    }
    say('losing the mouse ends the talk first, and only then pauses', r.lock.every(Boolean), String(r.lock));
    say('Esc puts a letter away', r.letter && r.put);
    await snap('mech-talk');
  }
  if (part === 'roofs') {
    // from above and from four sides, the first face met is always a face that is drawn: nothing is inside out
    const r = await page.evaluate(async () => {
      const T = await import('three'),
        { PLACES } = await import(new URL('./src/places.js', location.href)),
        g = longEbb.game,
        meshes = [],
        out = {};
      g.world.scene.updateMatrixWorld(true);
      g.world.scene.traverse((m) => {
        if (!m.isMesh || m.isInstancedMesh || !m.visible || !m.material.isMeshLambertMaterial || m.geometry.index) return;
        m.geometry.computeBoundingSphere();
        const c = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld),
          size = m.geometry.boundingSphere.radius;
        if (size > 2 && size < 200) meshes.push({ m, c, size, both: m.material.side === T.DoubleSide });
      });
      const was = new Set(meshes.map((q) => q.m.material)),
        sides = [...was].map((m) => [m, m.side]);
      for (const m of was) m.side = T.DoubleSide;
      const ray = new T.Raycaster(),
        n = new T.Vector3(),
        spots = [...PLACES.map((p) => [p.id, p.x, p.z, 56]), ['tenement', g.world.crab.pos.x, g.world.crab.pos.z, 22]];
      for (const [id, px, pz, wide] of spots) {
        const near = meshes.filter((q) => Math.hypot(q.c.x - px, q.c.z - pz) < q.size + wide),
          o = (out[id] = { rays: 0, inside: 0, at: [] });
        for (const d of [
          [0, -1, 0],
          [1, -0.7, 0],
          [-1, -0.7, 0],
          [0, -0.7, 1],
          [0, -0.7, -1],
        ]) {
          const dir = new T.Vector3(...d).normalize();
          for (let x = -wide; x <= wide; x += wide / 14)
            for (let z = -wide; z <= wide; z += wide / 14) {
              const at = new T.Vector3(px + x + 0.13, ground(px + x, pz + z) + 3, pz + z + 0.17);
              ray.set(at.clone().addScaledVector(dir, -90), dir);
              const hit = ray.intersectObjects(
                near.map((q) => q.m),
                false,
              )[0];
              if (!hit) continue;
              o.rays++;
              const q = near.find((k) => k.m === hit.object);
              if (q.both || n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).dot(dir) < 0.02) continue;
              o.inside++;
              if (o.at.length < 4) o.at.push([hit.point.x - px, hit.point.y - ground(px, pz), hit.point.z - pz].map((v) => v.toFixed(0)).join(','));
            }
        }
      }
      for (const [m, side] of sides) m.side = side;
      return out;
    });
    for (const [id, o] of Object.entries(r)) say(`no roof or wall is inside out at ${id}`, o.inside === 0, JSON.stringify(o));
  }
  if (part === 'under') {
    // walk the edge of everything: whatever stops her has to be drawn
    const r = await page.evaluate(async () => {
      const { pushShapes } = await import(new URL('./src/play/shapes.js', location.href)),
        { WALK } = await import(new URL('./src/config.js', location.href)),
        g = longEbb.game,
        t = g.traveller,
        o = { x: 0, z: 0 },
        out = { ramp: [], unseen: [], stops: 0, walked: 0 },
        { HOME, PLACES } = await import(new URL('./src/places.js', location.href));
      g.skiff.place(900, 900, 0);
      t.riding = false;
      // straight under the Mother Lamp's ramp, from both sides, all along it
      for (let z = -29; z <= -10; z += 0.5)
        for (const s of [-1, 1]) {
          t.place(HOME.x + s * 4.5, HOME.z + z);
          const y = t.pos.y;
          for (let k = 0; k < 130; k++) t.update(1 / 60, { x: -s, z: 0, run: false }, g.world.wind, g.world.sea, null);
          const under = ground(HOME.x, HOME.z) + ((z + 29.5) / 21) * 12.1 - 0.4 - ground(HOME.x, HOME.z + z);
          out.ramp.push({ z, s, room: +under.toFixed(1), through: (t.pos.x - HOME.x) * -s > 2.5 && Math.abs(t.pos.y - y) < 1.5 });
        }
      // and across every place on straight lines: where she is held, something must be there to see
      for (const p of PLACES)
        for (let k = 0; k < 44; k++) {
          const a = k * 0.72,
            off = ((k % 11) - 5) * 7,
            wish = { x: Math.cos(a), z: Math.sin(a), run: false };
          t.place(p.x - wish.x * 45 - wish.z * off, p.z - wish.z * 45 + wish.x * off);
          t.gliding = false;
          for (let c = 0; c < 900; c++) {
            const x = t.pos.x,
              z = t.pos.z;
            t.update(1 / 30, wish, g.world.wind, g.world.sea, null);
            out.walked++;
            if (c < 20 || !t.grounded) continue;
            const got = (t.pos.x - x) * wish.x + (t.pos.z - z) * wish.z;
            if (got > 0.02) continue;
            out.stops++;
            const slope = [0.4, 0.8, 1.2].some((d) => ground(t.pos.x + wish.x * d, t.pos.z + wish.z * d) - t.pos.y > d * 0.6),
              company = [...t.company()].some((q) => Math.hypot(q.x - t.pos.x, q.z - t.pos.z) < q.r + 1),
              crate = [...g.world.loose.near(t.pos.x, t.pos.z)].some((b) => Math.hypot(b.pos.x - t.pos.x, b.pos.z - t.pos.z) < b.r + 1);
            if (!slope && !company && !crate && !pushShapes(t.pos, WALK.radius + 0.35, [0.2, 0.6, 1, 1.4, 1.75], o))
              out.unseen.push(
                `${p.id} ${(t.pos.x - p.x).toFixed(0)},${(t.pos.y - ground(t.pos.x, t.pos.z)).toFixed(1)},${(t.pos.z - p.z).toFixed(0)}`,
              );
            break;
          }
        }
      return out;
    });
    const fits = r.ramp.filter((o) => o.room > 2.4),
      tight = r.ramp.filter((o) => o.room < 1.2);
    say(
      'she walks under the ramp wherever she fits',
      fits.length > 20 && fits.every((o) => o.through),
      `${fits.filter((o) => o.through).length}/${fits.length} ${JSON.stringify(fits.filter((o) => !o.through).slice(0, 3))}`,
    );
    say(
      'and is stopped where it comes down too low',
      tight.length && tight.every((o) => !o.through),
      `${tight.filter((o) => !o.through).length}/${tight.length}`,
    );
    say('nothing unseen stops her', r.stops > 100 && !r.unseen.length, `${r.stops} stops on ${r.walked} steps ${r.unseen.slice(0, 8).join(' | ')}`);
  }
  if (part === 'seen') {
    // up every stair and out on to the gallery, looking ahead, aside, level and down: how much of her is in the picture, whether
    // anything drawn comes between, and whether the eye ever jumps
    const r = await page.evaluate(async (only) => {
      const T = await import('three'),
        { Sight } = await import(new URL('./src/play/shapes.js', location.href)),
        g = longEbb.game,
        t = g.traveller,
        { renderer } = longEbb,
        W = 192,
        H = 108,
        shot = new T.WebGLRenderTarget(W, H),
        px = new Uint8Array(W * H * 4),
        pink = new T.MeshBasicMaterial({ color: '#ff00ff', side: T.DoubleSide }),
        sight = new Sight(),
        mine = [],
        out = [];
      t.model.root.traverse((m) => m.isMesh && mine.push([m, m.material]));
      const count = () => {
        renderer.setRenderTarget(shot);
        renderer.render(g.world.scene, g.camera);
        renderer.readRenderTargetPixels(shot, 0, 0, W, H, px);
        renderer.setRenderTarget(null);
        let n = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] < 60 && px[i + 2] > 200) n++;
        return n;
      };
      g.skiff.place(900, 900, 0);
      for (const l of g.world.lighthouses.list.filter((q) => q.place.gate && (!only || only.includes(q.place.id)))) {
        const p = l.place,
          o = { id: p.id, looks: 0, least: 1, hidden: [], walled: 0, frames: 0, jolt: 0, near: 9, leaps: [] },
          rise = l.top - l.y,
          around = l.R + 1.2;
        for (const turn of [0, 0.7, -0.7])
          for (const pitch of [0.16, 0.5]) {
            t.riding = false;
            g.rig.reach = undefined;
            if (p.id === 'stilt') g.world.works.get(p.id).angle = null; // the last climb pushed the beam to the head of the stair
            const last = new T.Vector3();
            let was = null;
            const begin = Math.max(1, rise - 14);
            for (let f = 0, up = begin; f < 900; f++) {
              // as she climbs: 5 m along the tread in a second, 6.4 m up to each turn
              const step = (5.2 / 60 / around) * (6.4 / (Math.PI * 2));
              up += step;
              const a = l.stairAngle + (up / 6.4) * Math.PI * 2;
              if (up > rise + 0.4) break;
              t.pos.set(p.x + Math.cos(a) * around, l.y + Math.min(up, rise) + 0.02, p.z + Math.sin(a) * around);
              if (f === 0) g.rig.focus.set(t.pos.x, t.pos.y + 1.55, t.pos.z);
              t.vel.set(0, 0, 0);
              t.grounded = true;
              g.rig.yaw = a + Math.PI / 2 + turn;
              g.rig.pitch = pitch;
              longEbb.advance(1 / 60);
              const eye = g.camera.position,
                rel = eye.clone().sub(g.rig.focus);
              if (f > 30) {
                // seen from her, turning with the stair
                rel.applyAxisAngle(new T.Vector3(0, 1, 0), a);
                const leap = was ? rel.distanceTo(was) : 0;
                if (leap > 0.3)
                  o.leaps.push(`${(rise - up).toFixed(2)} below, turn ${turn}, pitch ${pitch}: ${leap.toFixed(2)} to ${g.rig.reach.toFixed(1)} m`);
                o.jolt = Math.max(o.jolt, leap);
                was = rel;
                o.near = Math.min(o.near, eye.distanceTo(g.rig.focus));
                sight.gather(g.rig.focus, 8);
                o.frames++;
                const chest = g.rig.focus,
                  w = eye.clone().sub(chest);
                if (sight.open(chest, w.x, w.y, w.z) < 1) o.walled++;
              }
              last.copy(eye);
              if (f < 30 || f % 8) continue;
              for (const [m] of mine) m.material = pink;
              const seen = count(),
                others = [];
              g.world.scene.traverse((m) => {
                if (m.isMesh && m.visible && !mine.some(([q]) => q === m)) others.push(m);
              });
              for (const m of others) m.visible = false;
              const whole = count();
              for (const m of others) m.visible = true;
              for (const [m, keep] of mine) m.material = keep;
              o.looks++;
              const part = whole ? seen / whole : 0;
              o.least = Math.min(o.least, +part.toFixed(2));
              if (part < 0.5 && seen < W * H * 0.05)
                o.hidden.push(`${(rise - up).toFixed(1)} below, turn ${turn}, pitch ${pitch}: ${part.toFixed(2)}`);
            }
          }
        o.jolt = +o.jolt.toFixed(2);
        o.near = +o.near.toFixed(1);
        out.push(o);
      }
      return out;
    }, process.env.ONLY?.split(','));
    for (const o of r) {
      say(
        `she is in sight all the way up ${o.id}`,
        o.looks > 200 && !o.hidden.length,
        `${o.looks} looks, least ${o.least}, eye as near as ${o.near} m; ${o.hidden.length} hidden ${o.hidden.slice(0, 6).join(' | ')}`,
      );
      say(
        `nothing between, and no jolt, up ${o.id}`,
        o.walled < o.frames * 0.004 && o.jolt < 0.3,
        `${o.walled} of ${o.frames} frames with something between, ${o.jolt} m at most in one frame; ${o.leaps.length} leaps ${o.leaps.slice(0, 8).join(' | ')}`,
      );
    }
  }
  if (part === 'eye') {
    // turning on the spot in tight places: on six galleries, between houses, under the pier. Never a bar or a wall in the lens
    const r = await page.evaluate(async () => {
      const T = await import('three'),
        { HOME, PLACES } = await import(new URL('./src/places.js', location.href)),
        g = longEbb.game,
        t = g.traveller,
        ray = new T.Raycaster(),
        out = [],
        town = PLACES.find((p) => p.id === 'undertown'),
        spots = [];
      g.skiff.place(900, 900, 0);
      for (const l of g.world.lighthouses.list.filter((q) => q.place.gate))
        for (const d of [-1, 0, 1]) {
          const a = l.open.middle + Math.PI + d;
          spots.push([`${l.place.id} gallery`, l.place.x + Math.cos(a) * (l.R + 1.6), l.place.z + Math.sin(a) * (l.R + 1.6), l.top + 0.05]);
        }
      for (let k = 0; k < 8; k++) spots.push(['village', HOME.x + Math.cos(k * 0.8) * 38, HOME.z + Math.sin(k * 0.8) * 38]);
      for (let k = 0; k < 8; k++) spots.push(['undertown', town.x + ((k % 4) - 1.5) * 9, town.z + (k < 4 ? -8 : 10)]);
      for (const [name, x, z, y] of spots) {
        t.riding = false;
        t.place(x, z);
        if (y) t.pos.y = y;
        else {
          // dropped from above, so that she comes to rest where the game lets her: in the street or on a roof, never within one
          t.pos.y += 14;
          t.grounded = false;
          for (let f = 0; f < 240 && !(t.grounded && f > 20); f++) longEbb.advance(1 / 60);
        }
        g.rig.reach = undefined;
        const o = { name, looks: 0, blocked: 0, near: 9, jolt: 0, by: [] };
        let was = null;
        for (let f = 0; f < 260; f++) {
          g.rig.yaw = (f / 200) * Math.PI * 2;
          g.rig.pitch = 0.16;
          longEbb.advance(1 / 60);
          const eye = g.camera.position,
            rel = eye.clone().sub(g.rig.focus);
          if (f > 40) {
            o.near = Math.min(o.near, rel.length());
            if (was) o.jolt = Math.max(o.jolt, Math.abs(rel.length() - was));
          }
          was = rel.length();
          if (f < 40 || f % 5) continue;
          o.looks++;
          g.camera.updateMatrixWorld(true);
          let hit = 0;
          for (const px of [-0.4, 0, 0.4])
            for (const py of [-0.3, 0.1, 0.5]) {
              ray.setFromCamera(new T.Vector2(px, py), g.camera);
              ray.far = 0.8;
              const h = ray.intersectObjects(g.world.scene.children, true).find((q) => {
                if (!q.object.visible || !q.object.material.isMeshLambertMaterial) return false;
                for (let m = q.object; m; m = m.parent) if (m === t.model.root) return false;
                return true;
              });
              if (h) {
                hit++;
                o.last = `${f}: ${h.distance.toFixed(2)} m off, ${(h.point.y - t.pos.y).toFixed(1)} up, eye ${rel.length().toFixed(1)}`;
              }
            }
          if (hit > 2) {
            o.blocked++;
            o.by.push(`${hit} of 9 at ${o.last}`);
          }
        }
        out.push(o);
      }
      return out;
    });
    const looks = r.reduce((n, o) => n + o.looks, 0),
      bad = r.filter((o) => o.blocked);
    // a post of the bells may pass by
    say(
      'turning on the spot, nothing fills the lens',
      bad.reduce((n, o) => n + o.blocked, 0) < looks * 0.01 && bad.every((o) => o.blocked < 3),
      `${bad.reduce((n, o) => n + o.blocked, 0)} of ${looks} looks, from ${r.length} spots: ${bad.map((o) => `${o.name} ${o.by.join(' / ')}`).join(' | ')}`,
    );
    say(
      'and the eye glides',
      Math.max(...r.map((o) => o.jolt)) < 0.3,
      `${Math.max(...r.map((o) => o.jolt)).toFixed(2)} m at most in a frame, as near as ${Math.min(...r.map((o) => o.near)).toFixed(1)} m`,
    );
  }
  if (part === 'whistle') {
    // from inside, behind and on top of everything, on dry floor and at the fifth tide: no part of the way may lie in a wall
    const r = await page.evaluate(async () => {
      const { pushShapes } = await import(new URL('./src/play/shapes.js', location.href)),
        { pushOut } = await import(new URL('./src/play/solids.js', location.href)),
        { HOME, PLACES } = await import(new URL('./src/places.js', location.href)),
        g = longEbb.game,
        t = g.traveller,
        s = g.skiff,
        o = { x: 0, z: 0 },
        out = [];
      const call = (tide, name, x, z, y, from) => {
        const q = { tide, name, touched: 0, jumps: 0, pushed: 0 };
        // left where a skiff can be left: not inside a house, and afloat where there is water
        for (let k = 0; k < 40 && pushOut({ x: from[0], z: from[1] }, 1.7, ground(...from), ground(...from) + 2, o); k++)
          from = [from[0] + 1.5, from[1]];
        s.place(from[0], from[1], 1);
        s.pos.y = Math.max(s.pos.y, g.world.sea.level - 0.4);
        t.riding = false;
        t.place(x, z);
        if (y !== undefined) t.pos.y = y;
        t.vel.set(0, 0, 0);
        run(0.6);
        g.rig.yaw = Math.atan2(z - from[1], x - from[0]);
        run(0.1);
        const her = t.pos.clone(),
          start = s.pos.clone(),
          seen = !g.calling && Math.hypot(start.x - her.x, start.z - her.z) < 240;
        tap('KeyR');
        run(1 / 60);
        q.moved = Math.round(Math.hypot(s.pos.x - start.x, s.pos.z - start.z));
        if (seen && q.moved > 3) q.jumps++;
        let last = s.pos.clone();
        q.s = +run(24, () => {
          if (g.calling?.points) {
            if (pushShapes(s.pos, 1.1, [1.7], o) && Math.hypot(o.x, o.z) > 0.12) q.touched++;
            if (Math.hypot(s.pos.x - last.x, s.pos.z - last.z) > 1 && Math.hypot(last.x - t.pos.x, last.z - t.pos.z) < 240) q.jumps++;
          }
          last = s.pos.clone();
          return !!(g.calling || g.whistled);
        }).toFixed(1);
        q.pushed = +Math.hypot(t.pos.x - her.x, t.pos.z - her.z).toFixed(1);
        q.far = +Math.hypot(s.pos.x - t.pos.x, s.pos.z - t.pos.z).toFixed(1);
        q.up = +(t.pos.y - s.pos.y).toFixed(1);
        q.lies = [s.pos.x, s.pos.z].map((v) => v.toFixed(0)).join(',');
        const rest = s.pos.clone();
        run(2);
        q.slid = +s.pos.distanceTo(rest).toFixed(1);
        // and it is not held there: she boards, and it sails
        t.riding = true;
        let best = 0;
        for (const k of ['KeyW', 'KeyS']) {
          hold(k);
          run(3, () => void (best = Math.max(best, Math.hypot(s.pos.x - rest.x, s.pos.z - rest.z))));
        }
        hold();
        q.freed = +best.toFixed(1);
        t.riding = false;
        out.push(q);
      };
      for (const tide of [0, 5]) {
        for (let k = 0; k < tide; k++) g.journey.places[['penny', 'marrow', 'stilt', 'tooth', 'candle'][k]].lit = true;
        g.world.sea.setStep(tide, true);
        run(0.1);
        const round = (id, x, z, r, y) => {
          for (const a of [0.4, 2.5, 4.6])
            call(tide, id, x + Math.cos(a) * r, z + Math.sin(a) * r, y, [x - Math.cos(a) * (r + 32), z - Math.sin(a) * (r + 32)]);
        };
        for (const l of g.world.lighthouses.list) {
          round(`behind ${l.place.id}`, l.place.x, l.place.z, l.R + 6);
          call(tide, `on top of ${l.place.id}`, l.place.x + l.rim - 1, l.place.z, l.top, [l.place.x - 40, l.place.z - 20]);
        }
        for (const a of [0.2, 1.1, 2.4, 3.6, 5])
          call(tide, 'among the cottages', HOME.x + Math.cos(a) * 40, HOME.z + Math.sin(a) * 40, undefined, [
            HOME.x - Math.cos(a) * 44,
            HOME.z - Math.sin(a) * 44,
          ]);
        call(tide, 'under the ramp', HOME.x, HOME.z - 14, undefined, [HOME.x + 20, HOME.z - 60]);
        call(tide, 'by the pier', HOME.x + 48, HOME.z - 56, undefined, [HOME.x - 20, HOME.z - 60]);
        for (const p of PLACES.filter((q) => q.kind === 'wonder')) round(p.id, p.x, p.z, 26);
        call(tide, 'from across the world', 300, 480, undefined, [-600, -500]);
      }
      return out;
    });
    const bad = (f) => r.filter((o) => !f(o)).map((o) => JSON.stringify(o)),
      rule = (name, f) => say(name, !bad(f).length, `${r.length - bad(f).length}/${r.length} ${bad(f).slice(0, 4).join(' ')}`);
    rule('no part of its way lies in a wall', (o) => !o.touched);
    rule('it never leaps while it can be seen', (o) => !o.jumps);
    rule('it does not push her', (o) => o.pushed < 0.3 || Math.abs(o.up) > 4 || /top|among/.test(o.name));
    rule('it comes to a stop and stays', (o) => o.s < 23 && o.slid < 2.5);
    rule('it can be sailed away again', (o) => o.freed > 4);
    const near = r.filter((o) => o.far < 11 && Math.abs(o.up) < 4).length;
    say('mostly right beside her', near > r.length * 0.7, `${near}/${r.length}, longest ${Math.max(...r.map((o) => o.s))} s`);
  }
  if (part === 'ashore') {
    // berth against everything that stands on the sea floor, from every side, and step off: never into the rock
    const r = await page.evaluate(async () => {
      const g = longEbb.game,
        t = g.traveller,
        s = g.skiff,
        out = [];
      for (const l of g.world.lighthouses.list.filter((q) => q.place.id !== 'home')) {
        const o = { id: l.place.id, tried: 0, held: [] };
        for (let k = 0; k < 40; k++) {
          const a = k * 0.157 * 2,
            q = l.R + (k < 20 ? 7 : 11);
          t.riding = false;
          s.place(l.place.x + Math.cos(a) * (q + 22), l.place.z + Math.sin(a) * (q + 22), a + Math.PI + (k % 5) * 0.12);
          t.riding = true;
          t.pos.copy(s.pos);
          // straight at the tower until something stops her
          s.vel.set(Math.cos(s.heading) * 14, 0, Math.sin(s.heading) * 14);
          hold('KeyW');
          run(2.2);
          hold('KeyS');
          run(0.8);
          hold();
          if (g.deed()?.text !== 'Step off') continue;
          g.stepOff();
          o.tried++;
          const x = t.pos.x,
            z = t.pos.z;
          let far = 0;
          for (let w = 0; w < 6 && far < 4; w++) {
            hold('KeyW');
            run(1.4, (c) => {
              g.rig.yaw = a + w * 1.047;
              if (c > 0.3 && c < 0.33) longEbb.input.fresh.add('Space');
            });
            far = Math.max(far, Math.hypot(t.pos.x - x, t.pos.z - z));
          }
          hold();
          if (far < 4) o.held.push(`${(x - l.place.x).toFixed(1)},${(z - l.place.z).toFixed(1)}`);
        }
        out.push(o);
      }
      return out;
    });
    for (const o of r) say(`stepping off beside ${o.id} never lands her in a wall`, o.tried > 20 && !o.held.length, JSON.stringify(o));
  }
  if (part === 'loose') {
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller,
        s = g.skiff,
        { loose, litter } = g.world,
        big = () => [...loose.yards.values()].flatMap((lot) => [...lot]),
        out = { walk: [], sail: [], small: [], trap: [], still: [] };
      s.place(900, 900, 0);
      const crates = big().filter((b) => b.wide > 0.5);
      // a shoulder: whatever is met either moves off or stops her, and never holds her
      for (const b of crates.filter((_, i) => i % 9 === 0 || i > crates.length - 28)) {
        const from = b.pos.clone(),
          a = b.pos.x * 7;
        t.place(b.pos.x - Math.cos(a) * 3, b.pos.z - Math.sin(a) * 3);
        t.pos.y = Math.max(t.pos.y - 0, ground(t.pos.x, t.pos.z));
        g.rig.yaw = a;
        hold('KeyW', 'ShiftLeft');
        let inside = 0;
        run(1.6, () => {
          g.rig.yaw = a;
          if (Math.hypot(b.pos.x - t.pos.x, b.pos.z - t.pos.z) < b.r * 0.6 && Math.abs(b.pos.y - t.pos.y - 0.6) < 0.5) inside++;
        });
        hold();
        run(5);
        out.walk.push({
          v: +(b.vel.length() + b.whirl.length() * b.wide).toFixed(2),
          y: b.pos.y - g.world.sea.level,
          wide: +b.wide.toFixed(1),
          went: +b.pos.distanceTo(from).toFixed(1),
          inside,
          sunk: +(ground(b.pos.x, b.pos.z) - b.pos.y).toFixed(2),
          rest: !loose.awake.has(b),
        });
      }
      // a hull
      for (const b of crates.filter((_, i) => i % 40 === 5).slice(0, 14)) {
        const from = b.pos.clone();
        // a rock may stand on the way to it: then from another side
        for (let k = 0; k < 4 && b.pos.distanceTo(from) < 1; k++) {
          const a = b.pos.z * 3 + k * 1.57;
          t.riding = true;
          s.place(b.pos.x - Math.cos(a) * 14, b.pos.z - Math.sin(a) * 14, a);
          s.vel.set(Math.cos(a) * 16, 0, Math.sin(a) * 16);
          run(1.4, () => {
            if (Number.isNaN(s.pos.x + s.pos.y + s.vel.y + b.pos.x))
              throw Error('NaN ' + JSON.stringify([b.wide, from, a, s.pos, s.vel, b.pos, b.vel]));
          });
        }
        t.riding = false;
        s.place(900, 900, 0);
        t.place(b.pos.x + 12, b.pos.z + 12);
        run(5);
        out.sail.push({
          wide: +b.wide.toFixed(1),
          went: +b.pos.distanceTo(from).toFixed(1),
          sunk: +(ground(b.pos.x, b.pos.z) - b.pos.y).toFixed(2),
          rest: !loose.awake.has(b),
        });
      }
      // small finds underfoot
      t.place(20, 640);
      run(0.2);
      const before = litter.moved.size;
      hold('KeyW', 'ShiftLeft');
      run(12, (k) => {
        g.rig.yaw = k * 0.5;
      });
      hold();
      const kicked = litter.moved.size;
      t.riding = true;
      s.place(20, 640, 2);
      s.vel.set(-6, 0, 13);
      hold('KeyW', 'KeyA');
      run(6);
      hold();
      t.riding = false;
      out.small = [before, kicked, litter.moved.size, [...litter.moved.values()].filter((b) => ground(b.pos.x, b.pos.z) - b.pos.y > 0.4).length];
      return out;
    });
    const bad = (list, f) => list.filter((o) => !f(o)).map((o) => JSON.stringify(o));
    const walk = bad(r.walk, (o) => !o.inside && o.sunk < 0.3);
    say('nothing she walks into lets her through', !walk.length, `${r.walk.length - walk.length}/${r.walk.length} ${walk.slice(0, 5).join(' ')}`);
    say('and light things move', r.walk.filter((o) => o.went > 0.3).length > r.walk.length * 0.8, r.walk.map((o) => o.went).join(' '));
    const sail = bad(r.sail, (o) => o.went > 1 && o.sunk < 0.4);
    say('a hull sends them rolling', !sail.length, `${r.sail.map((o) => o.went).join(' ')} ${sail.slice(0, 4).join(' ')}`);
    say(
      'they come to rest',
      r.walk.concat(r.sail).filter((o) => !o.rest && o.v > 0.5).length <= 12,
      JSON.stringify(
        r.walk
          .concat(r.sail)
          .filter((o) => !o.rest)
          .slice(0, 9),
      ),
    );
    say('small finds are kicked aside', r.small[1] > r.small[0] && r.small[2] > r.small[1] + 3 && !r.small[3], r.small.join(' '));
  }
  if (part === 'works') {
    const r = await page.evaluate((only) => {
      const g = longEbb.game,
        t = g.traveller,
        j = g.journey,
        out = [];
      for (const [id, work] of g.world.works) {
        if (only && id !== only) continue;
        const l = work.l,
          o = { id };
        g.skiff.place(l.place.x + 24, l.place.z + 24, 0);
        t.riding = false;
        const top = work.spot(-1.45, l.R + 2);
        t.place(top.x, top.z);
        t.pos.y = l.top;
        run(0.3);
        j.lumens = 9;
        o.pour = g.deed()?.text;
        tap('KeyE');
        run(2.5);
        o.waits = !j.places[id].lit && j.places[id].oiled;
        const s0 = j.time;
        try {
          window.solve[id](work, o);
        } catch (e) {
          o.error = e.message;
        }
        hold();
        run(1.5, () => !j.places[id].lit);
        o.took = +(j.time - s0).toFixed(1);
        o.lit = j.places[id].lit;
        g.surge.wait = 500;
        run(9);
        out.push(o);
      }
      return out;
    }, process.env.ONLY);
    for (const o of r) say(`${o.id}: oil alone does not wake it, its machine does`, o.waits && o.lit && !o.error, JSON.stringify(o));
  }
  if (part === 'find') {
    const r = await page.evaluate(async () => {
      const g = longEbb.game,
        t = g.traveller,
        j = g.journey,
        list = g.world.lighthouses.list.filter((l) => l.place.id !== 'home'),
        out = { start: list.filter((l) => j.places[l.place.id].known).map((l) => l.place.id), sees: {}, told: {} };
      g.surge.wait = 1e4;
      // the glass, from the gallery of each lamp, turned slowly all the way round
      for (const l of list) {
        for (const o of list) j.places[o.place.id].known = false;
        const seen = new Set();
        for (const turn of [-1.6, 0, 1.6]) {
          const s = g.world.works.get(l.place.id).spot(turn, l.rim - 0.8);
          t.place(s.x, s.z);
          t.pos.y = l.top;
          run(0.4);
          for (const o of list) {
            if (o === l) continue;
            const a = Math.atan2(o.place.z - t.pos.z, o.place.x - t.pos.x);
            hold('KeyQ');
            run(1.4, () => {
              g.rig.yaw = a;
              g.rig.pitch = -Math.atan2(o.y + o.place.tall * 0.6 - t.pos.y - 1.6, Math.hypot(o.place.x - t.pos.x, o.place.z - t.pos.z));
            });
            hold();
            if (j.places[o.place.id].known) seen.add(o.place.id);
          }
        }
        out.sees[l.place.id] = [...seen];
      }
      for (const o of list) j.places[o.place.id].known = false;
      j.places.penny.lit = true;
      g.lead();
      run(0.1);
      out.trail = [g.route.points.length, g.target];
      longEbb.present(1);
      out.course = document.querySelector('#course').textContent;
      out.card = document.querySelector('#task p').textContent;
      j.places.marrow.known = true;
      g.aim(list.find((l) => l.place.id === 'marrow').place);
      run(0.1);
      longEbb.present(1);
      out.marked = [document.querySelector('#task h2').textContent, g.route.points.length];
      const { sea } = g.world,
        card = () => (longEbb.present(1), document.querySelector('#task p').textContent);
      sea.setStep(1, true);
      sea.setStep(2);
      out.rising = [card()];
      sea.setStep(0, true);
      out.rising.push(card());
      j.places.kelpwood.known = true;
      g.aim(g.world.keepsakes.list.find((k) => k.place.id === 'kelpwood').place);
      longEbb.present(1);
      out.wonder = document.querySelector('#task h2').textContent + ': ' + card();
      j.places.kelpwood.known = false;
      j.places.marrow.known = false;
      g.lead();
      for (const one of g.world.folk.list) {
        g.skiff.place(900, 900, 0);
        const p = one.root.position;
        t.place(p.x + 1.6, p.z + 1.6);
        run(0.2);
        const before = list.filter((l) => j.places[l.place.id].known).length;
        tap('KeyE');
        out.told[one.id] = list.filter((l) => j.places[l.place.id].known).length - before;
        tap('Escape');
      }
      g.guide(true);
      run(0.1);
      out.guided = [g.route.points.length > 10, g.target?.kind];
      return out;
    });
    say('a lamp she marks herself is named on the card, with no lights to it', r.marked.join() === 'Make for Old Marrow,0', r.marked);
    say(
      'while the sea climbs the card says how far it has to come, and then no more',
      /rising.* 8 m to come/.test(r.rising[0]) && !/rising/.test(r.rising[1]),
      r.rising,
    );
    say('a wonder she makes for is named on the card until its keepsake is taken', /^Make for .*: .*keepsake/.test(r.wonder), r.wonder);
    say('only Penny Light is on the chart at first', r.start.join() === 'penny');
    say(
      'from every lamp the glass finds others',
      Object.values(r.sees).every((s) => s.length > 0),
      JSON.stringify(r.sees),
    );
    say('and from Penny Light more than one, so there is a choice', r.sees.penny.length > 1);
    say('after the first lamp nothing leads: no lights, no distance', r.trail[0] === 0 && !r.trail[1] && !r.course, `card: ${r.card}`);
    say(
      'those who live down there tell the way',
      Object.values(r.told).some((n) => n) && Object.values(r.told).reduce((a, b) => a + b) >= 4,
      JSON.stringify(r.told),
    );
    say('a guided journey still has its lights', r.guided[0] && r.guided[1] === 'light');
  }
  if (part === 'choice') {
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller,
        j = g.journey,
        out = {},
        at = (id) => {
          const k = g.world.keepsakes.list.find((q) => q.place.id === id);
          g.skiff.place(600, 800, 0);
          t.riding = false;
          t.place(k.pos.x + 1.2, k.pos.z + 1.2);
          t.pos.y = k.pos.y;
          run(0.2);
          return g.deed()?.text;
        };
      out.first = at('minnow');
      tap('KeyE');
      run(0.3);
      out.took = j.places.minnow.kept;
      tap('Escape');
      out.second = at('undertown');
      tap('KeyE');
      run(0.3);
      out.refused = !j.places.undertown.kept;
      out.shallow = at('grandmother');
      j.light(g.world.lighthouses.list[0].place);
      g.world.sea.setStep(1, true);
      run(0.3);
      out.nextTide = at('undertown');
      out.risk = j.atRisk().map((w) => w.id);
      j.light(g.world.lighthouses.list[1].place);
      g.world.sea.setStep(2, true);
      run(0.3);
      out.lost = ['minnow', 'undertown', 'pearls'].filter((id) => j.places[id].lost);
      return out;
    });
    say(
      'one thing from the deep to a tide',
      r.took && r.refused && /only thing from the deep/.test(r.first) && /she has it/.test(r.second),
      JSON.stringify(r),
    );
    say('what lies shallower is not rationed', r.shallow === 'Open the box');
    say('the next tide lets her choose again', /only thing/.test(r.nextTide));
    say('and what was left behind is gone with the second lamp', r.risk.includes('undertown') && r.lost.join() === 'undertown');
  }
  if (part === 'surge') {
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller,
        s = g.skiff,
        j = g.journey,
        { sea, lumens } = g.world,
        out = [];
      for (const id of ['penny', 'marrow', 'stilt']) j.places[id].lit = true;
      sea.setStep(3, true);
      j.taught = ['walk', 'glass', 'ask', 'mark', 'drops'];
      // somewhere the surge will cover and the tide does not, and somewhere it will not
      let low, high;
      for (let k = 0; k < 9000 && !(low && high); k++) {
        const x = Math.cos(k) * (100 + k * 0.09),
          z = Math.sin(k) * (100 + k * 0.09),
          y = ground(x, z);
        if (y > sea.tide + 4 && y < sea.tide + 9 && Math.abs(ground(x + 5, z) - y) < 1) low ??= { x, z };
        if (y > sea.tide + 22) high ??= { x, z };
      }
      const tale = () => JSON.stringify([j.places, j.folk, [...j.gifts]]);
      const go = (name, at, riding, skiffAt) => {
        const o = { name };
        t.riding = false;
        s.place(skiffAt.x, skiffAt.z, 0);
        t.place(at.x, at.z);
        t.riding = riding;
        s.adrift = false;
        run(1);
        lumens.list.slice(0, 3).forEach((l) => Object.assign(l, { taken: true, home: [l.x, l.z] }));
        j.lumens = 3;
        const was = tale(),
          from = s.pos.clone(),
          taken = lumens.list.filter((l) => l.taken).length;
        g.surge.wait = 0;
        let warned = 0,
          crest = -99,
          ebb = 99;
        run(48, () => {
          if (g.surge.clock >= 0 && sea.level <= sea.tide + 0.01) warned += 1 / 60;
          crest = Math.max(crest, sea.level);
          ebb = Math.min(ebb, sea.level);
        });
        Object.assign(o, {
          warned: +warned.toFixed(0),
          crest: +(crest - sea.tide).toFixed(1),
          ebb: +(ebb - sea.tide).toFixed(1),
          lost: 3 - j.lumens,
          back: taken - lumens.list.filter((l) => l.taken).length,
          moved: +Math.hypot(s.pos.x - from.x, s.pos.z - from.z).toFixed(0),
          adrift: s.adrift,
          calm: sea.level === sea.tide && g.surge.clock < 0,
          same: tale() === was,
        });
        if (s.adrift && !riding) {
          tap('KeyR');
          run(0.5);
          o.deaf = !g.calling;
          t.place(s.pos.x + 3, s.pos.z + 2);
          t.pos.y = Math.max(t.pos.y, sea.level - 1);
          run(0.3);
          o.deed = g.deed()?.text;
          tap('KeyE');
          o.fetched = t.riding && !s.adrift;
        }
        out.push(o);
      };
      go('low, on foot', low, false, { x: low.x + 9, z: low.z });
      go('low, aboard', low, true, low);
      go('high, skiff beside her', high, false, { x: high.x + 9, z: high.z });
      return out;
    });
    const [low, aboard, high] = r;
    say(
      'a surge gives fair warning',
      r.every((o) => o.warned >= 15 && o.ebb < -3 && o.crest > 12),
      JSON.stringify(low),
    );
    say('caught low she loses oil, and it can be found again', low.lost === 2 && low.back === 2);
    say(
      'the skiff goes adrift, deaf to the whistle, until it is boarded',
      low.adrift && low.moved > 30 && low.deaf && low.fetched,
      `${low.moved} m, ${low.deed}`,
    );
    say('aboard, nothing is lost', !aboard.lost && !aboard.adrift, JSON.stringify(aboard));
    say('nor on high ground', !high.lost && !high.adrift && high.moved < 6, JSON.stringify(high));
    say(
      'and it takes nothing else',
      r.every((o) => o.same && o.calm),
    );
  }
  if (part === 'sound') {
    const r = await page.evaluate(async () => {
      const s = longEbb.game.sound,
        c = s.ctx,
        ear = c.createAnalyser();
      ear.fftSize = 4096;
      s.out.connect(ear);
      const wave = new Float32Array(4096),
        bins = new Float32Array(2048);
      const listen = async (ms) => {
        let peak = 0,
          sum = 0,
          n = 0,
          tone = 0,
          weight = 0;
        const end = performance.now() + ms;
        while (performance.now() < end) {
          await new Promise((r) => setTimeout(r, 45));
          ear.getFloatTimeDomainData(wave);
          for (const v of wave) {
            peak = Math.max(peak, Math.abs(v));
            sum += v * v;
            n++;
          }
          ear.getFloatFrequencyData(bins);
          bins.forEach((d, i) => {
            const a = 10 ** (d / 20);
            tone += (a * i * c.sampleRate) / 4096;
            weight += a;
          });
        }
        return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / n).toFixed(4), centre: Math.round(tone / weight) };
      };
      const still = { gust: 1, speed: 0, riding: false, grounded: true, water: false, lit: 0, night: false, bells: 0, shore: 0 },
        out = { state: c.state };
      const bed = async (name, more, ms = 1600) => {
        const timer = setInterval(() => s.update(0.03, { ...still, ...more }), 30);
        await new Promise((r) => setTimeout(r, 700));
        out[name] = await listen(ms);
        clearInterval(timer);
      };
      await bed('standing', {});
      await bed('rolling', { speed: 24, riding: true });
      await bed('afloat', { speed: 24, riding: true, water: true, shore: 1 });
      await bed('five lamps, night', { lit: 5, night: true }, 2500);
      for (const n of [
        'lumen',
        'step',
        'jump',
        'land',
        'cloak',
        'wing',
        'snap',
        'hop',
        'bump',
        'splash',
        'stomp',
        'whistle',
        'sight',
        'found',
        'keep',
        'page',
        'lost',
        'peal',
        'lamp',
        'home',
        'whale',
        'whale-splash',
      ]) {
        s.wind.g.gain.value = s.roll.g.gain.value = s.surf.g.gain.value = 0;
        s.play(n);
        out[n] = await listen(n === 'lamp' || n === 'home' || n === 'whale' ? 2600 : 420);
      }
      s.mute(true);
      await new Promise((r) => setTimeout(r, 900));
      out.muted = await listen(300);
      return out;
    });
    say('the sound is running', r.state === 'running', r.state);
    for (const [name, v] of Object.entries(r))
      if (v.peak !== undefined)
        say(name, name === 'muted' ? v.peak < 0.01 : v.peak > 0.02 && v.peak < 1.2, `peak ${v.peak} rms ${v.rms} centre ${v.centre} Hz`);
  }
};
