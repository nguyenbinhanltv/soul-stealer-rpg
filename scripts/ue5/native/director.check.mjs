import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it, vi } from 'vitest';
import * as enemies from '../../../src/game/enemies';
import { Rng } from '../../../src/game/rng';
import { composeWave, updateWaves } from '../../../src/game/waves';
import { createWorld } from '../../../src/game/world';

const recruit = who => [['husk', 'wisp', 'kasa', 'brute'].indexOf(who.kind), [null, 'volatile'].indexOf(who.trait)];
function compare(seed, number, slow) {
  const w = createWorld();
  const { player, wave } = w.state, p = w.director;
  w.rng = new Rng(seed);
  wave.number = number;
  wave.phase = 'fighting';
  p.groups = composeWave(number, w.rng);
  const expected = [[w.rng.state, p.groups.flat().length, ...p.groups.flatMap(g => [g.length, ...g.flatMap(recruit)])]];
  const input = [];
  let events = [], count = 0, reflected = 0;
  const rise = vi.spyOn(enemies, 'raise').mockImplementation((...args) => {
    const [, kind, x, z, trait] = args;
    events.push(...recruit({ kind, trait }), x, z);
    if (p.queue.some(e => e.x === -x && e.z === -z)) ++reflected;
    ++count;
    for (let i = 0; i < 5; ++i) w.rng.next();
    const foe = { kind, trait, hp: 1, anim: 'spawn', bornOf: 0 };
    w.state.enemies.push(foe);
    return foe;
  });
  try {
    for (let i = 0; i < 8000 && (p.groups.length || p.queue.length); ++i) {
      const follow = i % 2 && p.queue[0];
      player.x = follow ? follow.x : 10 * Math.sin(i / 120);
      player.z = follow ? follow.z : 10 * Math.cos(i / 120);
      if (i % (slow ? 124 : 17) === 0) w.state.enemies.shift();
      input.push([player.x, player.z, w.state.enemies.length]);
      events = [];
      updateWaves(w);
      expected.push([...events, wave.remaining, p.groupTimer, p.groups.length, w.rng.state, p.queue.length,
        ...p.queue.flatMap(e => [...recruit(e), e.x, e.z, e.delay])]);
    }
  } finally {
    rise.mockRestore();
  }
  assert.equal(count, expected[0][1]);
  assert(reflected > 0);
  const result = spawnSync(process.env.HK_NATIVE_DIR + '/director', [], {
    input: [[seed, number, input.length], ...input].map(a => a.join(' ')).join('\n') + '\n', encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  assert.equal(result.status, 0, result.stderr || String(result.error));
  const actual = result.stdout.trim().split('\n').map(line => line.trim().split(/\s+/).map(Number));
  assert.equal(actual.length, expected.length);
  for (let i = 0; i < actual.length; ++i) assert.deepEqual(actual[i], expected[i], 'director step ' + i);
}

for (let wave = 1; wave <= 3; ++wave) {
  it('plans spring wave ' + wave + ' with exact pack RNG, caps and shore reversal', () => {
    compare(12345, wave, false);
    compare(0xffffffff, wave, true);
  });
}
