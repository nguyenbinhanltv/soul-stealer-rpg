/** What the account knows of a player on a page that goes straight into the open world. */
import { afterEach, expect, it, vi } from 'vitest';
import { WorldApp } from '../../src/engine/WorldApp';
import { readChosen } from '../../src/engine/settings';
import { blankProfile } from '../../src/tower/profile';
import { hud } from '../../src/ui/store';

vi.mock('../../src/flags', async (load) => ({ ...(await load<object>()), accountTower: true }));
const { settings } = hud.get();
afterEach(() => {
  hud.set({ settings });
  vi.unstubAllGlobals();
});

it('takes over the language and the keys at once, and leaves the Tower alone', async () => {
  const kept = new Map<string, string>(),
    asked: string[] = [];
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, documentElement: {} }));
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) });
  vi.stubGlobal('fetch', async (path: string, { method = 'GET' }: RequestInit = {}) => {
    asked.push(method + ' ' + path);
    const choices = { language: { at: 5, value: 'vi' }, keys: { at: 5, value: { dash: 'KeyG' } }, binds: { at: 5, value: { q: 'KeyN' } } };
    return Response.json({ version: 3, profile: { ...blankProfile(), record: { wave: 9, points: 1, time: 1 } }, account: 'ab'.repeat(16), imports: [], choices, now: Date.now() });
  });
  hud.set({ settings: { ...settings, language: 'en' } });
  const app = new WorldApp(new EventTarget() as HTMLElement, () => {}, () => {}, () => {});
  try {
    await vi.waitFor(() => expect(hud.get().settings).toMatchObject({ language: 'vi', keys: { dash: 'KeyG' }, binds: { q: 'KeyN' } }), { timeout: 10_000 });
    expect(readChosen()).toEqual({ language: 'vi', keys: { dash: 'KeyG' }, binds: { q: 'KeyN' } });
    expect(asked).toEqual(['GET /world/tower']);
    expect(kept.has('hon-kiem.record')).toBe(false);
  } finally {
    app.dispose();
  }
});
