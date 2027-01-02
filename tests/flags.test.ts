import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flagsFor, type Flag } from '../src/flags';

/** What everybody has. */
const OPEN = Object.entries(DEFAULTS).flatMap(([name, open]) => (open ? name : []));
/** One that nobody has yet, whichever that is just now. `pseudo` stays shut for good. */
const shut = (Object.keys(DEFAULTS) as Flag[]).find((name) => !DEFAULTS[name])!;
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
  it('are off until they are ready for everybody', () => {
    expect(flagsFor('')).toEqual(DEFAULTS);
    // Whoever opens one for everybody writes it down here first. It may be shut again without a word.
    const ready = ['tower_classes', 'languages', 'hub', 'keys', 'feel', 'footwork', 'clips', 'scenery', 'tower', 'ordeal', 'layers', 'tower_layers', 'fist_real', 'seal_real', 'figures', 'felled', 'escapes', 'tells', 'winded', 'banner', 'moonlit', 'overhead', 'regrip', 'pairs', 'reels', 'foils', 'lamps', 'mends', 'amounts', 'shine', 'heat', 'swells', 'beckons', 'midway', 'refusals', 'terrain', 'ring', 'shallows', 'floes', 'banks', 'dusk', 'crags', 'nightfall', 'moonpath', 'outskirts', 'blossoms', 'plinth', 'drowned', 'ashen', 'chart', 'moonwater', 'drifts', 'ridges', 'hewn', 'spotlit', 'calm', 'sightline', 'massed', 'inkpool', 'bleached', 'inkland', 'cleared', 'swept', 'gouges', 'savage', 'limelight'];
    expect(OPEN.filter((name) => !ready.includes(name))).toEqual([]);
  });
  it('are turned on by name, and a name that nothing has is let go', () => {
    expect(flagsFor(shut)).toEqual({ ...DEFAULTS, [shut]: true });
    expect(flagsFor(` ${shut}, pseudo,constructor,nothing `)).toEqual({ ...DEFAULTS, [shut]: true, pseudo: true });
  });
  it('stay open to whoever has asked for them before, for others or for none', () => {
    for (const name of OPEN) for (const names of ['', name, name + ',' + shut, shut]) expect(flagsFor(names)).toHaveProperty(name, true);
  });
  it('are shut for one tab by a minus, to see what was there before', () => {
    for (const name of OPEN) expect(flagsFor(`-${name}`)).toEqual({ ...DEFAULTS, [name]: false });
    expect(flagsFor(`-${shut},-nothing`)).toEqual(DEFAULTS);
    expect(flagsFor(OPEN.map((name) => '-' + name).join())).toEqual(Object.fromEntries(Object.keys(DEFAULTS).map((name) => [name, false])));
  });
  it('last as long as the tab, until it is opened with none', async () => {
    const session = tab();
    expect((await open('?world&try=' + shut, session))[shut]).toBe(true);
    expect((await open('?world', session))[shut]).toBe(true);
    expect((await open('?try=', session))[shut]).toBe(false);
    expect((await open('', session))[shut]).toBe(false);
  });
  it('do without storage', async () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    expect((await open('?try=' + shut, blocked))[shut]).toBe(true);
    expect((await open('', blocked))[shut]).toBe(false);
  });
});
