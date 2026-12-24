/** What the Record of Ten Thousand Souls remembers from one visit to the next. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BLANK, fell, FAMILIES, forge, isKnown, KINDS, meet, readSouls, writeSouls } from '../src/engine/souls';
import type { RunRecord } from '../src/engine/record';
import { FIRST_MET, MAX_TIER } from '../src/game/config';
import { PAGES } from '../src/ui/screens/pages';

const KEY = 'hon-kiem.souls';
const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
});

describe('the record of ten thousand souls', () => {
  it('begins with the two blades he sets out with, and nobody met', () => {
    expect(readSouls(null)).toEqual(BLANK);
    expect(isKnown(BLANK, { sort: 'foe', kind: 'husk' })).toBe(false);
    expect(isKnown(BLANK, { sort: 'blade', archetype: 'slash', tier: 1 })).toBe(true);
    expect(isKnown(BLANK, { sort: 'blade', archetype: 'crush', tier: 1 })).toBe(false);
  });

  it('writes down whom he meets, counts whom he fells, and keeps the best blade of each family', () => {
    let record = meet(BLANK, 'toad');
    expect(record.foes).toEqual({ toad: 0 });
    expect(meet(record, 'toad')).toBe(record);
    record = fell(fell(record, 'toad'), 'husk');
    expect(record.foes).toEqual({ toad: 1, husk: 1 });
    record = forge(record, 'crush', 3);
    expect(forge(record, 'crush', 2)).toBe(record);
    expect(record.blades).toEqual({ slash: 1, pierce: 1, crush: 3 });
    expect(isKnown(record, { sort: 'blade', archetype: 'crush', tier: 2 })).toBe(true);
    expect(isKnown(record, { sort: 'blade', archetype: 'crush', tier: 4 })).toBe(false);
  });

  it('is the same after a reload', () => {
    const record = forge(fell(meet(BLANK, 'dragon'), 'husk'), 'slash', 5);
    writeSouls(record);
    expect(readSouls(null)).toEqual(record);
  });

  it('credits whoever played before there was a record with everybody up to there', () => {
    const { foes } = readSouls({ wave: 6 } as RunRecord);
    expect(Object.keys(foes).sort()).toEqual(KINDS.filter((kind) => FIRST_MET[kind] < 6).sort());
    expect(foes.warden).toBe(0);
    expect(foes.dragon).toBeUndefined();
  });

  it('believes nothing in the storage that cannot be true', () => {
    for (const text of ['', 'null', '[]', '{"foes":7,"blades":null}', '{"foes":{"husk":-1,"wisp":"9","nobody":3,"kasa":2.5},"blades":{"slash":"V","crush":-2}}']) {
      kept.set(KEY, text);
      expect(readSouls(null), text).toEqual(BLANK);
    }
    kept.set(KEY, '{"foes":{"kasa":4},"blades":{"pierce":99}}');
    expect(readSouls(null)).toEqual({ foes: { kasa: 4 }, blades: { ...BLANK.blades, pierce: MAX_TIER } });
  });

  it('does without a storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(readSouls(null)).toEqual(BLANK);
    expect(() => writeSouls(BLANK)).not.toThrow();
  });

  it('has a page for everybody, in the order in which they come', () => {
    expect(KINDS).toEqual([...KINDS].sort((a, b) => FIRST_MET[a] - FIRST_MET[b]));
    expect(new Set(KINDS)).toEqual(new Set(Object.keys(PAGES)));
    expect(FAMILIES).toHaveLength(3);
  });
});
