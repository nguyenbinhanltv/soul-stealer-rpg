/** Compare a local reference checkout with the default (disabled) area path.
 * Example after world-compare has built its reference: node scripts/verify/world-frames.mjs artifacts/released/<sha>
 * Each tree supplies its own rules, protocol, interest filter and encoder. No browser, account or database.
 */
import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { createServer } from 'vite';

const areas = ['shore', 'lake', 'palace', 'hunt', 'gate', 'warden'];
const callings = ['sword', 'fist', 'seal'];
const samples = 600;

async function rules(root) {
  const loader = await createServer({
    root, configFile: false,
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    return await Promise.all([
      'src/world/zone', 'src/world/build', 'src/world/journey', 'src/world/protocol',
      'src/world/shore', 'src/world/wire', 'server/world/interest', 'server/world/encounter',
    ].map(file => loader.ssrLoadModule('/' + file + '.ts')));
  } finally {
    await loader.close();
  }
}

function trace(modules, area, calling) {
  const [{ Zone }, { freshHero }, { unlock }, { key }, { places, camps }, { encodeFrame },
    { Interest }, { Encounter }] = modules;
  const hero = freshHero('Lam', calling);
  unlock(hero, common, 0);
  const zone = area === 'palace'
    ? new Encounter({ id: 'id', v: 1, kind: 'palace', hard: false, step: 1, seed: 1, members: ['p'], expires: 2e12 }, 0).zone
    : new Zone(area === 'lake' ? 'lake' : 'shore', 'id');
  const p = zone.join('p', hero);
  assert.equal(p.calling, calling);
  const near = { gate: places.gate, warden: places.boss, hunt: camps[6] }[area];
  const kind = { shore: 'dummy', lake: 'husk', palace: 'warden' }[area];
  const target = near ?? [...zone.mobs.values()].find(m => m.kind === kind);
  assert(target, 'No target for ' + area);
  Object.assign(p, { session: true, auto: false, x: target.x, z: target.z + 1.1, hp: 31, train: 999 });
  if (area === 'warden') {
    hero.quests.push('lake');
    zone.summon(p.id);
  }

  const interest = new Interest(), frames = [];
  for (let n = 0; n < samples * 4; n++) {
    p.input.keys = n % 82 === 5 ? key.slash : n % 120 === 9 ? key.cast : n === 97 ? key.dash : 0;
    p.lastInput = zone.t;
    zone.step();
    if (n % 4 !== 3) continue;
    const frame = interest.frame(zone, p, n);
    assert(!Object.hasOwn(frame, 'areaPreview'), 'Unexpected preview marker on ' + area);
    frames.push(encodeFrame(frame));
    zone.events.length = 0;
  }
  return frames;
}

assert(process.argv[2], 'Pass the path to a separate reference tree with its dependencies');
const root = realpathSync(process.cwd()), reference = realpathSync(process.argv[2]);
assert.notEqual(reference, root, 'Cannot compare the working tree with itself');
const before = await rules(reference), after = await rules(root);
// What only one of them knows is news, and its frames say more.
const common = before[2].features.filter((name) => after[2].features.includes(name));
const now = Date.now;
try {
  // Fix the date seen by tips and task deadlines, without replacing the tick clock.
  Date.now = () => 1798460000000;
  for (const area of areas) {
    for (const calling of callings) {
      const a = trace(before, area, calling), b = trace(after, area, calling);
      assert.equal(a.length, samples);
      assert.equal(b.length, samples);
      for (let i = 0; i < samples; i++) assert.deepEqual(b[i], a[i], `${area} · ${calling} · frame ${i + 1}`);
    }
  }
} finally {
  Date.now = now;
}
console.log(areas.length * callings.length * samples, 'binary frames identical with the area disabled:', reference);
