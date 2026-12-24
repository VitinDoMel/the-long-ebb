// Checks the systems the long playthrough does not reach: `PART=crab|vents|folk|bells|rides|leaving|sound node tools/drive.mjs tools/mechanics.mjs`.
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
        !r.fell && r.clear > 4 && r.up > -1.3 && r.up < 0.5 && (tide === 7 || /Wake|needs/.test(r.deed)) && r.back,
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
          hold('KeyW', 'Space');
          tap('Space');
          run(70, () => !((t.grounded && t.pos.y < goal.top - 5) || t.swimming));
          hold();
          r.down = t.pos.y < goal.top - 5;
          run(0.3);
          tap('KeyR');
          run(3.5);
          r.steps = +run(12, () => {
            toward(g.skiff.pos);
            hold('KeyW');
            return g.deed()?.text !== 'Board the skiff';
          }).toFixed(1);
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
  if (part === 'leaving') {
    // what a player does on the way from one lamp to the next: jump the railing with Space held, whistle, run along the lights
    const r = await page.evaluate(() => {
      const g = longEbb.game,
        j = g.journey,
        w = g.world,
        t = g.traveller,
        out = { glide: [], whistle: [], lights: [] };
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
        run(8); // long enough to see whether it slides away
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
      run(3);
      out.air = { far: +Math.hypot(g.skiff.pos.x - t.pos.x, g.skiff.pos.z - t.pos.z).toFixed(1), deed: g.deed()?.text };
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
    say('a jump on level ground leaves the cloak shut', !r.flat);
    for (const o of r.whistle)
      say(`whistle at ${o.at}`, o.deed === 'Board the skiff' && o.front && o.wind < 2.3 && (o.turn < 0.2 || o.wind > 1.8), JSON.stringify(o));
    say('whistled for in the air, it waits for the landing', r.air.deed === 'Board the skiff', JSON.stringify(r.air));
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
        t.place(p.x + 9, p.z + 7);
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
