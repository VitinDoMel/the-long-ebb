// How a player gets each lamp's machine going, with the keys a player has. Runs in the page; needs run, hold, tap and toward from the test.
export const solveWorks = () => {
  const { game: g, input } = longEbb,
    t = g.traveller;
  /** Walk round the gallery to a turn on it, keeping clear of the lamp and the rail. */
  const round = (work, turn, r = work.l.R + 1.6, near = 0.6) => {
    const { place } = work.l,
      goal = work.spot(turn, r),
      wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    hold('KeyW');
    return run(14, () => {
      const her = Math.atan2(t.pos.z - place.z, t.pos.x - place.x),
        left = wrap(turn + work.back - her),
        // never across the stair's opening
        way = Math.abs(wrap(her - work.back) + left) > Math.PI ? -Math.sign(left) : Math.sign(left),
        a = Math.abs(left) < 0.35 ? turn + work.back : her + way * 0.35,
        q = Math.abs(left) < 0.35 ? goal : { x: place.x + Math.cos(a) * r, z: place.z + Math.sin(a) * r };
      toward(q);
      return Math.hypot(t.pos.x - goal.x, t.pos.z - goal.z) > near;
    });
  };
  const stop = () => {
    hold();
    run(0.25);
  };
  window.solve = {
    penny(work) {
      round(work, -1.45);
      stop();
      hold('KeyE');
      run(3.5, () => work.done < 1);
    },
    marrow(work, o) {
      round(work, 0);
      stop();
      // listen first: the order in which they swing
      const heard = [];
      run(12, () => {
        work.bells.forEach((b, i) => b.swing > 0.97 && heard.at(-1) !== i && heard.push(i));
        return heard.length < 4;
      });
      o.heard = heard.join('');
      for (const i of heard) {
        round(work, [-1.35, -0.45, 0.45, 1.35][i], work.l.R + 1.3, 0.5);
        stop();
        tap('KeyE');
        run(0.2);
      }
    },
    stilt(work, o) {
      // put a shoulder to the half of the beam that lies over the boards, and walk it round until the wheel takes the wind
      const { place } = work.l,
        r = work.l.R + 2,
        wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
        off = () => wrap(2 * (g.world.wind.angle - work.angle)) / 2, // either face of the wheel will do
        beam = () => wrap(work.angle - work.back),
        her = () => wrap(Math.atan2(t.pos.z - place.z, t.pos.x - place.x) - work.back),
        go = (way) => {
          const a = her() + work.back + way * 0.35;
          toward({ x: place.x + Math.cos(a) * r, z: place.z + Math.sin(a) * r });
        };
      // the shorter way round that the boards allow
      const goal = [0, Math.PI].map((f) => wrap(g.world.wind.angle + f - work.back)).sort((a, b) => Math.abs(a) - Math.abs(b))[0],
        way = goal > beam() ? 1 : -1;
      // the far side of the beam is a jump away
      if ((beam() - her()) * way < 0) {
        hold('KeyW');
        run(8, () => {
          go(-way);
          if (Math.abs(beam() - her()) < 0.4 && t.grounded) input.fresh.add('Space');
          return (beam() - her()) * way < 0.3;
        });
        stop();
      }
      hold('KeyW');
      run(20, () => {
        go(way);
        return Math.abs(off()) > 0.1;
      });
      hold();
      run(5, () => !g.journey.places.stilt.lit);
      o.off = +off().toFixed(2);
    },
    tooth(work, o) {
      o.turns = 0;
      for (const [i, m] of work.mirrors.entries()) {
        round(work, [-1, 0, 1][i] * 1.047, work.l.R + 1, 0.6);
        stop();
        // turn it until its ray meets the next glass
        for (let k = 0; k < 6 && work.done < (i + 1) / 3 - 0.01; k++) {
          tap('KeyE');
          o.turns++;
          run(0.8, () => !g.journey.places.tooth.lit);
        }
        void m;
      }
    },
    candle(work, o) {
      round(work, 0, work.l.R + 1.2);
      const [first] = work.lanterns;
      hold('KeyW', 'ShiftLeft');
      run(0.35, () => toward(first.at));
      input.fresh.add('Space');
      run(0.45, () => toward(first.at));
      input.fresh.add('Space');
      hold('KeyW', 'Space');
      run(9, () => {
        const next = work.lanterns.find((w) => !w.lit);
        if (next) toward(next.at);
        return !t.grounded;
      });
      o.caught = work.caught;
    },
    far(work, o) {
      // down to the foot, and lean on each load until it is on the pan
      t.place(work.pan.x + 6, work.pan.z + 6);
      run(0.5);
      const loads = [...work.loose.near(work.pan.x, work.pan.z)].filter((b) => b.wide > 0.8);
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      const on = () => loads.filter((b) => flat(b.pos, work.pan) < 2.4).length;
      o.pushes = 0;
      for (const b of loads.sort((a, c) => flat(a.pos, work.pan) - flat(c.pos, work.pan))) {
        for (let k = 0; k < 14 && flat(b.pos, work.pan) > 1.7 && on() < 3; k++) {
          const d = flat(b.pos, work.pan),
            ux = (b.pos.x - work.pan.x) / d,
            uz = (b.pos.z - work.pan.z) / d,
            behind = { x: b.pos.x + ux * 1.9, z: b.pos.z + uz * 1.9 };
          // round it, not through it
          const her = { x: t.pos.x - b.pos.x, z: t.pos.z - b.pos.z };
          if (her.x * ux + her.z * uz < 0.8) {
            const side = Math.sign(her.x * -uz + her.z * ux) || 1,
              wide = { x: b.pos.x - uz * side * 2.4 + ux * 0.6, z: b.pos.z + ux * side * 2.4 + uz * 0.6 };
            hold('KeyW');
            run(5, () => {
              toward(wide);
              return flat(t.pos, wide) > 0.5;
            });
          }
          hold('KeyW');
          run(4, () => {
            toward(behind);
            return flat(t.pos, behind) > 0.45;
          });
          o.pushes++;
          run(2.2, () => {
            toward(work.pan);
            return flat(b.pos, work.pan) > 1.2 && flat(t.pos, b.pos) < 3.2;
          });
          stop();
        }
      }
      o.on = on();
      run(5, () => !g.journey.places.far.lit);
    },
  };
};
