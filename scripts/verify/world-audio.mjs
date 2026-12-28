/** Hear three sweeps from inside the lane in a 20-player fight. No audio files or game hooks ship. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { build } from 'vite';
import { launch } from './world-browser.mjs';
import { drive, radius, read } from './world-bots.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const webDir = 'artifacts/world-probe/audio';
process.env.VITE_WORLD = '1';
await build({
  logLevel: 'error',
  build: { outDir: webDir, emptyOutDir: true },
  plugins: [{
    name: 'observe-world-sound',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/src/engine/WorldApp.ts')) return;
      const mixer = 'this.sound = new Soundscape(settings.sound);';
      const signal = "this.sound.effect(cue, self.x, winter ? 'winter' : 'spring', 0, 'danger');";
      assert(code.includes(mixer) && code.includes(signal), 'Check world sound probe placement');
      return code.replace(mixer, mixer + 'window.observeSound(this.sound);')
        .replace(signal, 'window.incoming = { id: danger.id, kind: danger.kind, tick: danger.warn }; ' + signal);
    },
  }],
});

function monitor(others) {
  if (location.protocol !== 'http:') return;
  localStorage.setItem('hon-kiem.settings', JSON.stringify({
    version: 1, chosen: { quality: 'low', sound: 'full', effects: 100, others },
  }));
  let arrival = 0;
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    constructor(...args) {
      super(...args);
      this.addEventListener('message', () => { arrival = performance.now(); });
    }
  };
  const data = window.audioProbe = { peak: 0, calls: {}, alarms: [] };
  // Only starts during effect() count. The score and looping weather use other buses.
  let pending;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const result = start.apply(this, args);
    if (pending) pending.ms = performance.now() - arrival;
    return result;
  };
  window.observeSound = sound => {
    const effect = sound.effect.bind(sound);
    sound.effect = (cue, x, biome, delay = 0, priority) => {
      if (!window.listening) return effect(cue, x, biome, delay, priority);
      const role = priority ?? 'other';
      const totals = data.calls[role] ??= { played: 0, rest: 0, limit: 0, unavailable: 0 };
      const context = sound.mixer?.context;
      const key = priority ? priority + '/' + cue.sound : cue.sound;
      const gap = context?.currentTime + delay - (sound.lastPlayed.get(key) ?? -1);
      const rest = sound.bank?.soundOf(cue.sound).rest;
      pending = {};
      effect(cue, x, biome, delay, priority);
      if (pending.ms !== undefined) totals.played++;
      else if (context?.state !== 'running') totals.unavailable++;
      else if (gap < rest) totals.rest++;
      else totals.limit++;
      if (role === 'danger') data.alarms.push({ ...window.incoming, ms: pending.ms });
      data.peak = Math.max(sound.playing, data.peak);
      pending = undefined;
    };
  };
}

const bots = [];
let timer;
const f = await launch({ webDir, provider: { WORLD_AREA_PREVIEW: 'shore' } });
try {
  const others = process.argv.includes('--quiet') ? 0 : 100;
  const quests = ['shrine', 'bridge', 'bamboo'];
  const g = await f.server.create('Nghe chuông', { x: places.gate.x, z: places.gate.z + 1.4 }, quests);
  const p = await f.play(g, {
    touch: true, width: 844, height: 390,
    prepare: page => page.addInitScript(monitor, others),
  });
  assert(p.frame.areaPreview);
  for (let i = 1; i < 20; i++) {
    const b = await f.server.create('Đồng hành ' + i, radius(places.gate, i * 2.4, 2.4), quests);
    bots.push(await f.server.connect(b, read));
  }
  timer = setInterval(() => bots.forEach((b, i) => drive(b, i, 'gate')), 50);
  const due = new Set();
  p.onFrame = frame => {
    const gate = [...p.slots.values()].find(a => a.kind === 'gate');
    if (gate?.warn > frame.tick && gate.warn <= frame.tick + 60) due.add(gate.warn);
  };
  await p.page.evaluate(() => { window.listening = true; });
  await until(() => p.frame.gate.phase === 'fight', 'No gate fight', 35000);
  assert.equal(p.frame.online, 20);
  const start = performance.now();
  while (performance.now() - start < 30000 && !p.frame.dead && p.frame.gate.phase === 'fight') {
    await p.page.keyboard.press('j');
    if (!p.frame.cast) await p.page.keyboard.press('e');
    await wait(200);
  }
  const data = await p.page.evaluate(() => window.audioProbe);
  console.log(JSON.stringify({ others, due: [...due], ...data }));
  assert.equal(p.frame.online, 20);
  assert(due.size >= 3, 'No sample of three distinct incoming sweeps');
  assert.deepEqual(data.alarms.filter(a => a.kind === 'gate').map(a => a.tick), [...due]);
  const unique = new Set(data.alarms.map(a => a.id + '/' + a.tick));
  assert.equal(unique.size, data.alarms.length, 'A repeated frame sounded twice');
  assert(data.alarms.every(a => a.ms >= 0 && a.ms <= 50), 'Missing or delayed warning');
  assert(data.calls.local?.played > 0 && data.peak > 0 && data.peak <= 24);
  if (others) assert(data.calls.remote?.played > 0);
  else assert.equal(data.calls.remote, undefined);
} finally {
  clearInterval(timer);
  for (const b of bots) b.ws.terminate();
  await f.stop();
}
