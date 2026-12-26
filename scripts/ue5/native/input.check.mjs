import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { it, vi } from 'vitest';
import { leanOf } from '../../../src/engine/gamepad';
import { InputController } from '../../../src/engine/input';

const buttons = ['slash', 'dash', 'dashHeld', 'volley', 'volleyHeld', 'wheel', 'myriad',
  'formation', 'cycleTarget', 'toggleAuto', 'preciseDash'];
const bit = name => 1 << buttons.indexOf(name);
const flags = state => buttons.reduce((mask, name) => state[name] ? mask | bit(name) : mask, 0);
const stream = (precise, play) => {
  vi.stubGlobal('window', new EventTarget());
  let ms = 0, x = 0, z = 0;
  const now = vi.spyOn(performance, 'now').mockImplementation(() => ms);
  const web = new InputController(new EventTarget(), {});
  web.enabled = true;
  web.precise = precise;
  const input = ['mode 0 0 0 ' + Number(precise)], expected = [];
  const down = {};
  const set = { volley: v => web.setVolley(v), slash: v => web.setSlash(v), dash: v => web.setDash(v) };
  const row = (op, bits, a = x, b = z) => input.push([op, ms, a, b, bits].join(' '));
  const api = {
    wait(delta) { ms += delta; },
    move(a, b) { x = a; z = b; web.setStick(x, z); },
    press(name) { web.press(name); row('press', bit(name)); },
    hold(name, value) {
      set[name](value);
      down[name] = value;
      if (value) row('press', bit(name));
    },
    clear() {
      window.dispatchEvent(new Event('blur'));
      for (const key in down) down[key] = false;
      x = z = 0;
      row('clear', 0);
    },
    sample(pad) {
      if (pad) {
        const axis = leanOf(...pad);
        web.setStick(axis.x, axis.z);
        row('pad', flags(down), ...pad);
      } else row('sample', flags(down));
      const result = web.sample();
      expected.push([Math.trunc(result.moveX * 99) || 0, Math.trunc(result.moveZ * 99) || 0, flags(result)]);
      return flags(result);
    },
  };
  try {
    play(api);
    const child = spawnSync(process.env.HK_NATIVE_DIR + '/input', [], {
      encoding: 'utf8', input: input.join('\n') + '\n',
    });
    if (child.error) throw child.error;
    assert.equal(child.status, 0, child.stderr);
    const rows = child.stdout.trim().split(/\r?\n/).map(s => s.split(' ').map(Number));
    assert.equal(rows.length, expected.length);
    rows.forEach((actual, i) => assert.deepEqual(actual, expected[i], 'input sample ' + i));
  } finally {
    web.dispose();
    now.mockRestore();
    vi.unstubAllGlobals();
  }
};

for (const precise of [false, true]) {
  it('preserves 100 taps per action including between samples, precise=' + precise, () =>
    stream(precise, ({ press, wait, sample, hold }) => {
      for (const name of buttons.filter(n => !n.endsWith('Held') && n !== 'preciseDash')) {
        for (let i = 0; i < 100; i++) {
          if (i % 2 && ['slash', 'dash', 'volley'].includes(name)) {
            hold(name, true);
            wait(2);
            hold(name, false);
          } else press(name);
          wait(i % 5 ? 10 : 95);
          assert.equal(sample() & bit(name), bit(name));
          wait(17);
          assert.equal(sample(), 0);
        }
      }
    }));

  it('tracks simultaneous holds, direction at dash, freeze and focus loss, precise=' + precise, () =>
    stream(precise, ({ move, press, wait, sample, hold, clear }) => {
      move(0.9, -1);
      press('dash');
      move(-1, 1);
      hold('volley', true);
      hold('slash', true);
      wait(160);
      sample();
      sample();
      sample();
      press('slash');
      sample();
      sample();
      hold('dash', true);
      press('cycleTarget');
      clear();
      assert.equal(sample(), 0);
      move(1, 0);
      press('dash');
      wait(200);
      assert(sample() & bit('dash'));
      press('volley');
      wait(200.001);
      assert.equal(Boolean(sample() & bit('volley')), !precise);
      for (let i = 0; i < 18; i++) press(i < 2 ? 'toggleAuto' : 'slash');
      for (let i = 0; i < 34; i++) sample();
    }));
}

it('reproduces the pad radial thresholds before 99-step quantization', () =>
  stream(false, ({ sample }) => {
    for (const length of [0, 0.19, 0.2, 0.2001, 0.4, 0.87, 0.9399, 0.94, 1, 1.1]) {
      for (let i = 0; i < 60; i++) {
        sample([length * Math.cos(i * 0.137), length * Math.sin(i * 0.137)]);
      }
    }
  }));
