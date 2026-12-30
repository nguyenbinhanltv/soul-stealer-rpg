import { expect, it } from 'vitest';
import { HOSTILE_COLOR, SLASH_COLOR, SOUL_COLOR, setWarning } from '../../src/render/palette';
import { flashColor, answerText, healthDrain } from '../../src/render/worldFeedback';
import { speakers } from '../../src/i18n';
import type { Effect } from '../../src/world/protocol';

const hit: Effect = { type: 'hit', amount: 3, x: 0, z: 0 };
const parry: Effect = { type: 'parry', x: 0, z: 0 };

it('keeps the dynamic warning light for hurt and uses slash light for a confirmed hit in every area', () => {
  try {
    for (const color of ['vermilion', 'yellow'] as const) {
      setWarning(color);
      expect(flashColor(hit)).toBe(SLASH_COLOR);
      expect(flashColor({ ...hit, hurt: true })).toBe(HOSTILE_COLOR);
      expect(flashColor(parry)).toBe(SOUL_COLOR);
    }
  } finally {
    setWarning('vermilion');
  }
});

it('keeps guard, counter, ice and dodge distinct and localizes the answer to each calling', () => {
  expect(answerText(speakers.vi, parry, false)).toBe('ĐỠ');
  expect(answerText(speakers.vi, parry, true)).toBe('');
  expect(answerText(speakers.vi, { ...parry, evaded: true }, true)).toBe('NÉ');
  expect(answerText(speakers.vi, { ...parry, amount: 0 }, true)).toBe('ĐỠ');
  for (const [by, label] of [['sword', 'PHẢN KIẾM'], ['fist', 'PHẢN QUYỀN'], ['seal', 'PHẢN PHÙ']] as const)
    expect(answerText(speakers.vi, { ...parry, amount: 1, by }, true)).toBe(label);
  expect(answerText(speakers.vi, { ...parry, type: 'shield' }, true)).toBe('KHIÊN');
  expect(answerText(speakers.vi, { ...parry, type: 'shield' }, false)).toBe('');
  expect(answerText(speakers.vi, { ...parry, type: 'shield' }, false, true)).toBe('KHIÊN');
  expect(answerText(speakers.en, { ...parry, evaded: true }, true)).toBe('DODGE');
  // Struck without losing health is no parry, and any other hit shows its number instead.
  for (const preview of [false, true]) {
    expect(answerText(speakers.vi, { ...hit, hurt: true, amount: 0 }, preview)).toBe('KHÔNG MẤT MÁU');
    for (const other of [hit, { ...hit, hurt: true }, { ...hit, amount: 0 }]) expect(answerText(speakers.vi, other, preview)).toBe('');
  }
});

it('drains color continuously below 30% of current max HP and retains the existing death treatment', () => {
  for (const max of [105, 120, 140, 300]) {
    const drain = (fraction: number) => healthDrain(max * fraction, max, false, true);
    expect(drain(1)).toBe(0);
    expect(drain(.30)).toBeCloseTo(0);
    expect(drain(.299)).toBeGreaterThan(0);
    expect(drain(.15)).toBeCloseTo(.21);
    expect(drain(0)).toBeCloseTo(.42);
    expect(healthDrain(1, max, false, false)).toBe(0);
    for (const preview of [false, true]) expect(healthDrain(0, max, true, preview)).toBe(.85);
  }
});
