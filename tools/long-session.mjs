// Half an hour of play at speed, wandering by sail and on foot with the chart opened now and then. Reports memory and frame cost each few minutes.
// STAGE=voyage plays at a middle tide with the world still half unknown; STAGE=after plays the free sea once the tale is done.
const MINUTES = Number(process.env.MINUTES ?? 30),
  EVERY = 5;

export default async ({ page, open }) => {
  const stage = process.env.STAGE ?? 'voyage';
  await open('');
  await page.click('#begin');
  const chrome = await page.context().newCDPSession(page);
  await chrome.send('Performance.enable');
  await page.evaluate(async (stage) => {
    window.requestAnimationFrame = () => 0;
    const g = longEbb.game,
      j = g.journey,
      inp = longEbb.input,
      { LIGHTS } = await import('/src/places.js');
    Object.assign(j, { boarded: true, taught: ['walk', 'sail', 'wind', 'drops', 'dry', 'brake', 'climb'] });
    LIGHTS.slice(0, stage === 'after' ? 6 : 3).forEach((l) => (j.places[l.id].lit = true));
    if (stage === 'after') {
      j.done = true;
      g.world.whales.gather(-190, -40);
    }
    g.world.sea.setStep(stage === 'after' ? 7 : 3, true);
    const gl = longEbb.renderer.getContext(),
      px = new Uint8Array(4);
    let t = 0;
    const aim = (k) => LIGHTS[(k * 5 + 2) % 6];
    window.play = (seconds) => {
      for (let s = 0; s < seconds; s += 1 / 30, t += 1 / 30) {
        const leg = Math.floor(t / 50),
          sailing = leg % 3 !== 2,
          to = aim(leg);
        if (g.traveller.riding !== sailing) {
          if (sailing) g.skiff.place(g.traveller.pos.x, g.traveller.pos.z, 0);
          else g.traveller.place(g.skiff.pos.x, g.skiff.pos.z);
          g.traveller.riding = sailing;
        }
        const p = sailing ? g.skiff.pos : g.traveller.pos,
          a = Math.atan2(to.z - p.z, to.x - p.x),
          swing = Math.floor(t * 0.4) % 5;
        inp.held.clear();
        inp.held.add('KeyW');
        if (sailing) {
          const off = Math.atan2(Math.sin(a - g.skiff.heading), Math.cos(a - g.skiff.heading));
          if (off > 0.08) inp.held.add('KeyD');
          if (off < -0.08) inp.held.add('KeyA');
          g.world.wind.base = a + 0.6;
          if (swing === 3) inp.held.add('Space');
        } else {
          g.rig.yaw = a;
          inp.held.add('ShiftLeft');
          if (swing === 1) inp.fresh.add('Space');
        }
        if (Math.floor(t * 30) % 1200 === 600) {
          longEbb.openChart(true);
          longEbb.present(1 / 30);
          longEbb.openChart(false);
        }
        longEbb.advance(1 / 30);
        if (Math.floor(t * 30) % 15 === 0) longEbb.present(1 / 30);
      }
    };
    window.frame = () => {
      const all = [];
      for (let k = 0; k < 40; k++) {
        const a = performance.now();
        longEbb.advance(1 / 60);
        longEbb.present(1 / 60);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        all.push(performance.now() - a);
      }
      return all.sort((a, b) => a - b)[20];
    };
    window.step = () => {
      const a = performance.now();
      for (let k = 0; k < 300; k++) longEbb.advance(1 / 60);
      return (performance.now() - a) / 300;
    };
  }, stage);
  const rows = [];
  for (let m = 0; m <= MINUTES; m += EVERY) {
    if (m) await page.evaluate((s) => window.play(s), EVERY * 60);
    await chrome.send('HeapProfiler.collectGarbage');
    const metrics = Object.fromEntries((await chrome.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const row = await page.evaluate(() => {
      const { memory, programs } = longEbb.renderer.info;
      let things = 0;
      const shapes = new Set();
      longEbb.game.world.scene.traverse((o) => {
        things++;
        if (o.geometry) shapes.add(o.geometry);
      });
      return {
        step: window.step(),
        frame: window.frame(),
        geometries: memory.geometries,
        textures: memory.textures,
        programs: programs.length,
        things,
        shapes: shapes.size,
        stamps: longEbb.game.chart.stamps.length,
        save: Object.values(localStorage).join('').length,
        level: longEbb.quality.level,
      };
    });
    row.heap = metrics.JSHeapUsedSize / 1048576;
    row.nodes = metrics.Nodes;
    row.listeners = metrics.JSEventListeners;
    rows.push(row);
    console.log(
      `${stage} ${String(m).padStart(2)} min  heap ${row.heap.toFixed(1)} MB  step ${row.step.toFixed(2)} ms  frame ${row.frame.toFixed(1)} ms  geometries ${row.geometries}  textures ${row.textures}  programs ${row.programs}  objects ${row.things}  page nodes ${row.nodes}  listeners ${row.listeners}  chart marks ${row.stamps}  save ${(row.save / 1024).toFixed(0)} KB`,
    );
  }
  const early = rows[1],
    late = rows.at(-1),
    ok = (what, good, more) => console.log(`${good ? 'ok' : 'FAIL'}  ${what} ${more}`);
  ok('memory settles', late.heap < early.heap * 1.1 + 3, `${early.heap.toFixed(1)} to ${late.heap.toFixed(1)} MB`);
  ok(
    'nothing piles up on the graphics card',
    late.geometries <= late.shapes + 12 && late.textures <= early.textures + 4,
    `${late.geometries} shapes sent, ${late.shapes} in the world; textures ${early.textures} to ${late.textures}`,
  );
  ok(
    'nothing piles up in the world or the page',
    late.things <= early.things + 5 && late.nodes <= early.nodes + 60,
    `${early.things}/${early.nodes} to ${late.things}/${late.nodes}`,
  );
  ok('each step costs the same', late.step < early.step * 1.4 + 0.2, `${early.step.toFixed(2)} to ${late.step.toFixed(2)} ms`);
  const known = () => {
    const v = longEbb.game.chart.veil,
      d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data;
    let clear = 0;
    for (let k = 3; k < d.length; k += 4) clear += d[k] < 128;
    return clear / (d.length / 4);
  };
  const before = await page.evaluate(known);
  await page.evaluate(() => longEbb.game.journey.save(() => longEbb.game.extra()));
  await open('');
  await page.click('#resume');
  const after = await page.evaluate(known);
  ok(
    'the chart is as known after a reload',
    Math.abs(before - after) < 0.01,
    `${(before * 100).toFixed(1)}% before, ${(after * 100).toFixed(1)}% after`,
  );
};
