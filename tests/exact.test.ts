/** The simulation's own maths: right, the same everywhere, and the only one it uses. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Math as Exact } from '../src/game/exact';
import { Rng } from '../src/game/rng';

const GAME = join(import.meta.dirname, '../src/game');

describe('the exact maths', () => {
  it('comes to what the built-in one comes to, but for the last digits', () => {
    const rng = new Rng(9);
    const off = new Map<string, number>();
    const compare = (name: string, own: number, builtIn: number) => {
      const error = Math.abs(own - builtIn) / Math.max(1e-9, Math.abs(builtIn));
      if (!(error <= (off.get(name) ?? 0))) off.set(name, error);
    };
    for (let i = 0; i < 100_000; i++) {
      const angle = rng.range(-300, 300);
      const [x, y] = [rng.range(-20, 20), rng.range(-20, 20)];
      const share = rng.next();
      compare('sin', Exact.sin(angle), Math.sin(angle));
      compare('cos', Exact.cos(angle), Math.cos(angle));
      compare('atan2', Exact.atan2(y, x), Math.atan2(y, x));
      compare('asin', Exact.asin(2 * share - 1), Math.asin(2 * share - 1));
      compare('acos', Exact.acos(2 * share - 1), Math.acos(2 * share - 1));
      compare('exp', Exact.exp(x), Math.exp(x));
      compare('pow', Exact.pow(share, 1.35), share ** 1.35);
      compare('whole pow', Exact.pow(1.13, i % 90), 1.13 ** (i % 90));
    }
    for (const [name, error] of off) expect(error, name).toBeLessThan(1e-13);
  });

  it('is right at the edges', () => {
    expect([Exact.sin(0), Exact.cos(0), Exact.exp(0), Exact.pow(7, 0), Exact.pow(0, 1.35), Exact.pow(2, -2)]).toEqual([0, 1, 1, 1, 0, 0.25]);
    expect([Exact.atan2(0, 0), Exact.atan2(0, -1), Exact.atan2(-0, -1), Exact.atan2(1, 0), Exact.atan2(-1, 0)]).toEqual([0, Math.PI, Math.PI, Math.PI / 2, -Math.PI / 2]);
    expect([Exact.asin(1), Exact.acos(1), Exact.acos(-1)]).toEqual([Math.PI / 2, 0, Math.PI]);
    expect([Exact.exp(-1e9), Exact.exp(1e9)]).toEqual([0, Infinity]);
    for (const nonsense of [Exact.sin(Infinity), Exact.cos(NaN), Exact.exp(NaN), Exact.pow(-1, 0.5), Exact.acos(1.1)]) expect(nonsense).toBeNaN();
  });

  /** Taken down once. Whatever changes it, changes every run, and no two browsers may disagree about it. */
  it('gives exactly these numbers', () => {
    const rng = new Rng(4);
    const numbers = new Float64Array(80_000);
    for (let i = 0; i < numbers.length; ) {
      const [a, b] = [rng.range(-50, 50), rng.range(-1, 1)];
      for (const value of [Exact.sin(a), Exact.cos(a), Exact.atan2(a, b), Exact.asin(b), Exact.acos(b), Exact.exp(b * 9), Exact.pow(b * b, 0.62), Exact.pow(1.2, i % 40)]) numbers[i++] = value;
    }
    expect(createHash('sha256').update(new Uint8Array(numbers.buffer)).digest('hex').slice(0, 16)).toMatchInlineSnapshot(`"d7d180a5dbb20e03"`);
  });
});

describe('the simulation', () => {
  it('uses no other', () => {
    const wrong: string[] = [];
    for (const file of readdirSync(GAME, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts') || file === 'exact.ts') continue;
      const code = readFileSync(join(GAME, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      if (/\bMath\./.test(code) && !/^import \{ Math \} from '\.\.?\/exact';$/m.test(code)) wrong.push(`${file}: import { Math } from './exact', or browsers will disagree about the run`);
      if (code.includes('**')) wrong.push(`${file}: use Math.pow of './exact' instead of **`);
      if (/\b(Date|performance|globalThis)\b|\bwindow\.|Math\.random/.test(code)) wrong.push(`${file}: a run may depend on nothing but its seed and its input`);
    }
    expect(wrong).toEqual([]);
  });
});
