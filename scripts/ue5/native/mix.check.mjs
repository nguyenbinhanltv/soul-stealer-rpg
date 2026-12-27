import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { cueFor } from '../../../src/audio/cues';
import { soundOf } from '../../../src/audio/sounds';
import { TICK } from '../../../src/game/config';
import { training } from './training.mjs';

// Logical scheduling in the paired-Husk scene, with both opponents on screen.
// This cannot measure the time from Play() to a physical speaker.
function schedule(cast) {
  const { w, step } = training(12345, [-1.8, 5, 2.4, 6.5], cast, true);
  const starts = [], last = new Map();
  for (let tick = 1; tick <= 1200; tick++) {
    const { won, dead } = step(0, 0, cast && (tick === 42 || tick === 49) ? 8 : 0);
    for (const e of w.events.splice(0)) {
      const cue = cueFor(e, false);
      if (!cue) continue;
      const { sound } = cue;
      const now = tick * TICK;
      if (now - (last.get(sound) ?? -1) < soundOf(sound).rest) continue;
      last.set(sound, now);
      starts.push([tick, sound.toLowerCase()]);
    }
    if (won || dead) {
      assert.equal(won, cast);
      assert.equal(tick, cast ? 268 : 1178);
      return starts;
    }
  }
  assert.fail('training did not finish');
}

const win = schedule(true), lose = schedule(false);
const expected = [win, lose, win];

function verify(text) {
  assert.doesNotMatch(text, /Fatal error|Pond match stopped|: Error:|Ensure condition failed/i);
  const rounds = [[], [], []];
  let round = 0, late = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.includes('Pond audio tick')) {
      const row = /Pond audio tick (\d+) (\w+) late (-?[\d.]+) ms$/.exec(line);
      assert.ok(row && round < 3, 'bad audio marker');
      const [, tick, sound, delay] = row;
      assert.ok(Number(delay) >= 0 && Number(delay) <= 40, 'late start request at tick ' + tick);
      late = Math.max(late, Number(delay));
      rounds[round].push([Number(tick), sound.toLowerCase()]);
    } else if (line.includes('Pond result ')) {
      assert.ok(round < 3 && line.includes('Pond result ' + round + ' tick ' + [268, 1178, 268][round] + ' hp '));
      round++;
    }
  }
  assert.equal(round, 3);
  assert.deepEqual(rounds, expected, 'audio onset, duplicate or missing effect');
  const mixes = [...text.matchAll(/Pond mixer (\d+) starts (\d+) voices (\d+) Hz (\d+) ch peak ([\d.]+) active (\d+) \/ (\d+)/g)];
  assert.equal(mixes.length, 1);
  const [count, voices, rate, channels, peak, active, total] = mixes[0].slice(1).map(Number);
  assert.equal(count, rounds.flat().length);
  assert.ok(voices > 0 && voices <= 32 && rate > 0 && channels > 0);
  assert.ok(peak > 0.01 && peak <= 1 && active > 1000 && active <= total);
  assert.equal(text.match(/Pond match checks complete/g)?.length, 1);
  return { count, rate, channels, peak, maxRequestDelayMs: late };
}

it('matches the web schedule for both victories and the idle defeat', () => {
  assert.deepEqual(expected.map(r => r.length), [25, 17, 25]);
  assert.deepEqual(win.filter(([, sound]) => sound === 'launch').map(([tick]) => tick), [59, 63]);
});

it('rejects missing, duplicated, shifted and late requests even if the mixer reports success', () => {
  const log = expected.map((starts, i) => starts.map(([tick, sound]) =>
    'Pond audio tick ' + tick + ' ' + sound + ' late 0.00 ms\n').join('') +
    'Pond result ' + i + ' tick ' + [268, 1178, 268][i] + ' hp 0\n').join('') +
    'Pond mixer 67 starts 7 voices 48000 Hz 2 ch peak 0.12 active 1200 / 2400\nPond match checks complete';
  assert.equal(verify(log).count, 67);
  const marker = 'Pond audio tick 59 launch late 0.00 ms\n';
  for (const bad of ['', marker + marker, marker.replace('59', '60'), marker.replace('0.00', '40.01')])
    assert.throws(() => verify(log.replace(marker, bad)));
  assert.throws(() => verify(log.replace('peak 0.12', 'peak 0.00')));
  assert.throws(() => verify(log.replace('checks complete', 'stopped')));
});

if (process.env.HK_MIX_LOG) {
  it('checks the supplied UE mixer capture against web events', () => {
    console.log(verify(readFileSync(process.env.HK_MIX_LOG, 'utf8')));
  });
}
