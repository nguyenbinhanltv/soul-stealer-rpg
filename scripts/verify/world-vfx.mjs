/** Orthographic readback of the actual ground shader, independent of the pond camera and bloom. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { build, createServer } from 'vite';
import { launch } from './world-browser.mjs';

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ attacks }, { threatened }] = await Promise.all([
  loader.ssrLoadModule('/src/world/warden.ts'),
  loader.ssrLoadModule('/src/world/telegraph.ts'),
]).finally(() => loader.close());

const webDir = 'artifacts/world-probe/ink';
process.env.VITE_WORLD = '1';
await build({
  logLevel: 'error',
  build: { outDir: webDir, emptyOutDir: true },
  plugins: [{
    name: 'observe-world-ink',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/src/render/worldView.ts')) return;
      const site = 'this.effects = new WorldEffects(this.context, this.cast, this.blades);';
      assert(code.includes(site), 'Check the view probe placement');
      return code.replace(site, site + `
        window.inkProbe = { view:this, WorldThreats, WorldEffects, Scene:T.Scene,
          Camera:T.OrthographicCamera, Target:T.WebGLRenderTarget, Color:T.Color };`);
    },
  }],
});

const size = 384, span = 12;
const cases = [
  { name: 'fan', kind: 'warden', ...attacks.fan, face: 0.37 },
  { name: 'ring', kind: 'warden', ...attacks.ring },
  { name: 'gate', kind: 'gate', z: -4, radius: 8 },
];

function inspect({ size, span, foe, mode }) {
  const { view, WorldThreats, WorldEffects, Scene, Camera, Target, Color } = window.inkProbe;
  const gl = view.canvas, scene = new Scene();
  const prev = gl.getRenderTarget(), color = gl.getClearColor(new Color()), alpha = gl.getClearAlpha();
  const target = new Target(size, size);
  const r = span / 2;
  const camera = new Camera(-r, r, r, -r, 0.1, 40);
  camera.position.y = 15;
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  const danger = new WorldThreats(scene);
  const fx = new WorldEffects({ ...view.context, scene }, { flash: 0 }, view.blades);
  fx.setField(mode);
  const self = { x: 0, z: 2 };
  const remote = true;
  // A friendly array, a rushing fist and two flying swords cross the danger area.
  fx.receive([
    { type: 'cast', by: 'seal', x: -3, z: 4, to: self, remote, family: 'pierce' },
    { type: 'rush', by: 'fist', x: -3, z: 2, to: { x: 3, z: 2 }, remote },
    { type: 'cast', x: 0, z: 5, to: foe, family: 'slash' },
    { type: 'cast', x: 3, z: 3, to: foe, remote, family: 'crush' },
  ], self);
  const frames = [];
  const mesh = scene.getObjectByName('vfx.telegraphs');
  const pixels = () => {
    gl.render(scene, camera);
    const out = new Uint8Array(size * size * 4);
    gl.readRenderTargetPixels(target, 0, 0, size, size, out);
    return out;
  };
  try {
    gl.setRenderTarget(target);
    gl.setClearColor(0, 0);
    for (const offset of [-1, 0, 1, 12]) {
      const dt = offset === -1 ? 0.08 : offset === 12 ? 11 / 60 : 1 / 60;
      const snow = foe.kind === 'warden';
      const frame = { area: snow ? 'lake' : 'shore', winter: snow, tick: foe.warn + offset, areaPreview: true };
      danger.draw([foe], frame, self, 0, dt, frame.tick / 60, true);
      fx.draw(dt, self, danger.fields, !!danger.active.size);
      const ordered = [];
      scene.traverse(o => {
        if (o.material?.transparent) o.onBeforeRender = () => ordered.push(o.name);
      });
      const picture = pixels();
      const last = ordered.at(-1);
      const visible = scene.children.filter(o => o !== mesh && o.visible);
      for (const o of visible) o.visible = false;
      const mask = pixels().filter((_, i) => i % 4 === 3);
      for (const o of visible) o.visible = true;
      const row = { offset, last, active: danger.active.size, drawn: mask.some(a => a > 0) };
      if (offset === -1) row.mask = Array.from(mask);
      if (offset !== 12) {
        // False background for layer inspection only, before post-processing.
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size);
        for (let p = 0; p < size * size; p++) {
          const i = 4 * p, j = 4 * ((size - 1 - Math.floor(p / size)) * size + p % size);
          for (let k = 0; k < 3; k++) image.data[j + k] = 255 * Math.sqrt(picture[i + k] / 255);
          image.data[j + 3] = 255;
        }
        ctx.putImageData(image, 0, 0);
        row.image = canvas.toDataURL();
      }
      frames.push(row);
    }
    return frames;
  } finally {
    gl.setRenderTarget(prev);
    gl.setClearColor(color, alpha);
    target.dispose();
    danger.dispose();
    fx.dispose();
  }
}

// For each disagreement find the nearest opposite sample of the server shape.
// Measure in metres, including the dark external outline and rasterisation error.
function maxError(foe, mask, threshold) {
  const unit = span / size, search = Math.ceil(threshold / unit);
  const inside = (x, y) => threatened(foe, {
    x: (x + 0.5) * unit - span / 2,
    z: span / 2 - (y + 0.5) * unit,
  });
  let maximum = 0;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const truth = inside(i, j);
    // Count a pixel at 5% coverage, including the visible ink outside the rim.
    if ((mask[j * size + i] >= Math.ceil(0.05 * 255)) === truth) continue;
    let nearest = Infinity;
    for (let y = -search; y <= search; y++) for (let x = -search; x <= search; x++)
      if (inside(i + x, j + y) !== truth) nearest = Math.min(nearest, Math.hypot(x, y));
    maximum = Math.max(maximum, nearest * unit);
  }
  return maximum;
}

const f = await launch({ webDir, provider: { WORLD_AREA_PREVIEW: 'shore' } });
try {
  const hero = await f.server.create('Nét mực', {});
  const p = await f.play(hero, {
    touch: true, width: 568, height: 320,
    prepare: page => page.addInitScript(() => {
      if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
        version: 1, chosen: { quality: 'low', sound: 'off', warning: 'yellow', flashes: 'off' },
      }));
    }),
  });
  assert(p.frame.areaPreview);
  for (const move of cases) {
    const foe = { id: 'm9', x: 0, z: 0, face: 0, warn: 100, ...move };
    let reference;
    for (const mode of ['full', 'soft', 'off']) {
      const rows = await p.page.evaluate(inspect, { size, span, foe, mode });
      const mask = Buffer.from(rows[0].mask);
      if (reference) assert(mask.equals(reference), move.name + ' changed with ally effects');
      reference = mask;
      assert.deepEqual(rows.map(r => r.active), [1, 0, 0, 0]);
      assert.deepEqual(rows.map(r => r.drawn), [true, true, true, false]);
      for (const { offset, image, last } of rows) if (image) {
        writeFileSync(`artifacts/world-play/ink-${move.name}-${mode}-${offset}.png`, Buffer.from(image.split(',')[1], 'base64'));
        assert.equal(last, 'vfx.telegraphs');
      }
      // The gate is a 3 m lane. Use the half-width as the stricter distance.
      const threshold = 0.1 * (foe.kind === 'gate' ? 1.5 : foe.radius);
      const error = maxError(foe, mask, threshold);
      console.log(move.name, mode, 'Max error in metres', error);
      assert(error <= threshold);
    }
  }
} finally {
  await f.stop();
}
