// Reuse the instrumented page after context recovery, before final disposal.
import assert from 'node:assert/strict';
export async function soak(page, rounds = 4) {
  const samples = [];
  for (let i=0; i<rounds; i++) {
    const sample = await page.evaluate(round => {
      const { app, sim } = window.__HON_KIEM__;
      app.toTitle();
      app.set({weather:true,inkFlow:true,distantLod:round%2===1,iceLut: round % 2 === 1, staticShadows: true, quality: round % 2 ? 'medium' : 'low'});
      app.practice({ wave: round % 2 ? 5 : 10, blade: 'standard', safe: true, biome:round % 2 ? 'winter':'spring' });
      for (let tick=0; tick<90; tick++) window.render(1/60,false);
      window.render(1/60);
      app.pause();
      app.again();
      window.render(1/60);
      if (sim.takeTape() !== null) throw Error('Practice recording');
      return { ...app.renderer.info.memory, programs: app.renderer.info.programs.length };
    }, i);
    samples.push(sample);
    if (i === 1) {
      await page.evaluate(() => window.__HON_KIEM__.app.renderer.forceContextLoss());
      await page.waitForFunction(() => window.__HON_KIEM__.app.lost);
      await page.evaluate(() => window.__HON_KIEM__.app.renderer.forceContextRestore());
      await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused',null,{timeout:120000});
    }
    if (i >= 5) for (const key of ['geometries','textures','programs'])
      assert.ok(sample[key] <= samples[2+i%2][key]+12, 'Growth in '+key);
  }
  console.table(samples);
  return samples;
}
