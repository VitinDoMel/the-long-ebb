// Checks the systems the long playthrough does not reach: `PART=crab|vents|folk|bells|sound node tools/drive.mjs tools/mechanics.mjs`.
export default async ({ page, open, snap }) => {
  const say = (name, ok, more = '') => {
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
    if (!ok) process.exitCode = 1;
  };
  await open('');
  await page.click('#begin');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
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
        let top = 0;
        run(1.2, () => void (top = Math.max(top, t.pos.y)));
        // steer clear of the stair and come down
        run(14, () => {
          g.rig.yaw = away;
          hold('KeyW', 'ShiftLeft');
          return !(t.grounded || t.swimming);
        });
        const down = t.grounded || t.swimming;
        return {
          best,
          tries,
          once,
          top: Math.round(top - from.y),
          wet: from.wet,
          down,
          met: j.bellsMet,
          peals: j.peals.length,
          name: g.hud.last ?? '',
        };
      }, tide);
      say(`tide ${tide}: a whole peal`, r.best === 7 && r.once === 3 && r.met && r.peals === tide + 1 && r.down, JSON.stringify(r));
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
