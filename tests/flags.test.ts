import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flagsFor } from '../src/flags';

const tab = (kept?: string) => {
  const store = new Map(kept === undefined ? [] : [['hon-kiem.try', kept]]);
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
};
/** What a page finds that is opened at this address. */
async function open(search: string, storage: unknown) {
  vi.resetModules();
  vi.stubGlobal('location', { search });
  vi.stubGlobal('sessionStorage', storage);
  return (await import('../src/flags')).flags;
}
afterEach(() => vi.unstubAllGlobals());

describe('switches', () => {
  it('are off until their default says otherwise', () => {
    expect(flagsFor('')).toEqual(DEFAULTS);
    expect(Object.values(DEFAULTS)).not.toContain(true);
  });
  it('are turned on by name, and a name that nothing has is let go', () => {
    expect(flagsFor('languages')).toEqual({ ...DEFAULTS, languages: true });
    expect(flagsFor(' languages, pseudo,constructor,nothing ')).toEqual({ ...DEFAULTS, languages: true, pseudo: true });
  });
  it('last as long as the tab, until it is opened with none', async () => {
    const session = tab();
    expect((await open('?world&try=languages', session)).languages).toBe(true);
    expect((await open('?world', session)).languages).toBe(true);
    expect((await open('?try=', session)).languages).toBe(false);
    expect((await open('', session)).languages).toBe(false);
  });
  it('do without storage', async () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    expect((await open('?try=languages', blocked)).languages).toBe(true);
    expect((await open('', blocked)).languages).toBe(false);
  });
});
