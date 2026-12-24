// Milliseconds a picture costs on every quality step, with the GPU made to finish. SOFTWARE=1 draws on the processor alone: the weakest machine there is.
export default async ({ page, open, snap }) => {
  const [w, h] = (process.env.SIZE ?? '1280x720').split('x').map(Number);
  await page.setViewportSize({ width: w, height: h });
  await open('');
  await page.click('#begin');
  const n = Number(process.env.N ?? 24);
  for (const level of (process.env.LEVELS ?? '0,1,2,3,4').split(',').map(Number)) {
    console.log(
      `${w}x${h} step ${level}:`,
      await page.evaluate(
        async ({ level, n }) => {
          window.requestAnimationFrame = () => 0;
          const { game: g, renderer: r, quality } = longEbb,
            gl = r.getContext(),
            px = new Uint8Array(4),
            out = [];
          quality.set(level);
          const { setHour } = await import('/src/world/atmosphere.js');
          for (const [name, x, z, yaw, hour] of [
            ['floor', 352, 238, 0.62, 16.4],
            ['Undertown', -89, -735, -1.58, 20.8],
          ]) {
            setHour(hour);
            g.traveller.riding = false;
            g.traveller.place(x, z);
            g.rig.yaw = yaw;
            for (let k = 0; k < 5; k++) longEbb.advance(1 / 60);
            const all = [];
            for (let k = 0; k < n; k++) {
              const a = performance.now();
              longEbb.advance(1 / 60);
              longEbb.present(1 / 60);
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
              all.push(performance.now() - a);
            }
            all.sort((a, b) => a - b);
            out.push(`${name} ${all[n >> 1].toFixed(1)}`);
          }
          return out.join(', ') + ' ms';
        },
        { level, n },
      ),
    );
    await page.evaluate(() => longEbb.present(1));
    if (process.env.SNAP) await snap(`w${level}`);
  }
};
