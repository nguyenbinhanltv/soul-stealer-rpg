import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { it, vi } from 'vitest';
import { ARMS_ORDER, BIOME_ORDER } from '../../../src/game/config';
import { Rng } from '../../../src/game/rng';
import { createSim } from '../../../src/game/sim';
import { openTape, recorded } from '../../../src/game/tape';
import * as world from '../../../src/game/world';
import { IDLE } from '../../../tests/bot';

const keys = ['slash', 'dash', 'dashHeld', 'volley', 'volleyHeld', 'wheel', 'myriad', 'formation', 'cycleTarget', 'toggleAuto', 'preciseDash'];

function compare(file, seed) {
  const make = vi.spyOn(world, 'createWorld');
  const sim = createSim();
  const w = make.mock.results[0].value;
  make.mockRestore();
  const next = Rng.prototype.next;
  let count = 0;
  const values = [], rows = [];
  const spy = vi.spyOn(Rng.prototype, 'next').mockImplementation(function () {
    const value = next.call(this);
    if (this === w.rng) {
      values.push(value * 4294967296);
      count++;
    }
    return value;
  });
  try {
    const step = openTape(sim, readFileSync(file), seed, input => {
      const mask = keys.reduce((bits, key, i) => bits | (+input[key] << i), 0);
      rows.push([Math.round(input.moveX * 99), Math.round(input.moveZ * 99), mask,
        BIOME_ORDER.indexOf(sim.state.biome), w.rng.state, count, ...values].join(' '));
      values.length = 0;
      sim.drainEvents();
    });
    const header = [BIOME_ORDER.indexOf(sim.state.biome), +sim.state.player.autoSlash, ARMS_ORDER.indexOf(sim.state.arms)];
    while (step()) assert(rows.length <= 3600);
    const input = [[seed, rows.length, ...header].join(' '), ...rows].join('\n') + '\n';
    const proc = spawnSync(process.env.HK_NATIVE_DIR + '/tape', [file], { input, encoding: 'utf8' });
    if (proc.error) throw proc.error;
    assert.equal(proc.status, 0, proc.stderr || 'tape exit ' + proc.status);
    return proc.stdout.trim();
  } finally {
    spy.mockRestore();
  }
}

it('decodes every U01 tick, repeats the web RNG draws and writes identical tape bytes', () => {
  assert.equal(compare('docs/ue5/ordinary-12345.tape', 12345), '3600 ticks, 1405 draws, 7269 bytes');
});

it('preserves seasons, key order, held buttons, extreme axes and preciseDash', () => {
  const sim = recorded(createSim());
  sim.state.player.autoSlash = false;
  sim.startRun({ biome: 'winter', arms: 'empty', seed: 0xffffffff });
  for (let i = 0; i < 300; i++) {
    if (i === 140) sim.setBiome('summer');
    if (i === 270) sim.setBiome('autumn');
    sim.step(i < 140 ? IDLE : { ...IDLE, moveX: i % 2 ? -1 : 1, moveZ: (i - 220) / 71,
      [keys[i % keys.length]]: true, dash: i % keys.length === 1 || i % keys.length === 10 });
  }
  const file = process.env.HK_NATIVE_DIR + '/all-keys.tape';
  writeFileSync(file, sim.takeTape());
  assert.match(compare(file, 0xffffffff), /^300 ticks,/);
});
