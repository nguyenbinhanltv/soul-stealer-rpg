/** What the player has set: it is kept, it survives whatever the storage holds, and it goes before the wishes of the system. */
import { readdirSync, readFileSync } from 'node:fs';
import { Color } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALLOWED, type Field, readChosen, settingsOf, writeChosen } from '../src/engine/settings';
import { flags } from '../src/flags';
import { BIOME_ORDER } from '../src/game/config';
import { MODES } from '../src/modes';
import { HOSTILE_COLOR, PALETTES, setWarning, SOUL_COLOR } from '../src/render/palette';
import { PARTS, SETTINGS, settingsIn, wordsOf } from '../src/ui/hub/settings';

const KEY = 'hon-kiem.settings';
const DEVICE = { quality: 'medium', calm: false } as const;

let drawer: Map<string, string>;
beforeEach(() => {
  drawer = new Map();
  vi.stubGlobal('localStorage', { getItem: (key: string) => drawer.get(key) ?? null, setItem: (key: string, value: string) => void drawer.set(key, value) });
});
afterEach(() => {
  setWarning('vermilion');
  vi.unstubAllGlobals();
});

describe('what is kept', () => {
  it('takes the language from the browser until he chooses one, also for a save from before', () => {
    vi.stubGlobal('navigator', { languages: ['vi-VN', 'en'] });
    drawer.set(KEY, '{"version":1,"chosen":{"sound":"soft"}}');
    expect(settingsOf(readChosen(), DEVICE)).toMatchObject({ language: 'vi', sound: 'soft' });
    writeChosen({ ...readChosen(), language: 'en' });
    expect(settingsOf(readChosen(), DEVICE)).toMatchObject({ language: 'en', sound: 'soft' });
    drawer.set(KEY, '{"version":1,"chosen":{"language":"fr","sound":"soft"}}');
    expect(readChosen()).toEqual({ sound: 'soft' });
  });
  it('keeps an independent open-world level and respects an older opt-out', () => {
    expect(settingsOf({}, DEVICE).fieldMusic).toBe(50);
    expect(settingsOf({ music: 0 }, DEVICE).fieldMusic).toBe(0);
    writeChosen({ music: 0, fieldMusic: 75, effects: 25 });
    expect(settingsOf(readChosen(), DEVICE)).toMatchObject({ music: 0, fieldMusic: 75, effects: 25 });
  });

  it('allows a fixed graphics tier without changing the adaptive default', () => {
    expect(settingsOf({}, DEVICE).adaptive).toBe(true);
    writeChosen({ adaptive: false });
    expect(settingsOf(readChosen(), DEVICE)).toMatchObject({ quality: 'medium', adaptive: false });
  });

  it('is what he has touched, and nothing else', () => {
    expect(readChosen()).toEqual({});
    writeChosen({ shake: 'soft', music: 25, autoSlash: false });
    expect(readChosen()).toEqual({ shake: 'soft', music: 25, autoSlash: false });
    expect(settingsOf(readChosen(), DEVICE)).toMatchObject({ shake: 'soft', music: 25, autoSlash: false, quality: 'medium', flashes: 'full' });
    // Another device, another quality, because he has never asked for one.
    expect(settingsOf(readChosen(), { quality: 'low', calm: false }).quality).toBe('low');
  });

  it('may be blocked, broken, or from another time', () => {
    for (const kept of ['', 'null', '7', '[]', '{"version":1}', '{"version":1,"chosen":null}', '{"version":"1","chosen":{"shake":"off"}}', '{"version":99,"chosen":{"shake":"off"}}', '{"chosen"']) {
      drawer.set(KEY, kept);
      expect(readChosen(), kept).toEqual({});
    }
    drawer.set(KEY, JSON.stringify({ version: 1, chosen: { shake: 'wild', music: 30, effects: '50', flashes: 'soft', toString: true, quality: null, looks: 'true', sound: 'soft' } }));
    expect(readChosen()).toEqual({ flashes: 'soft', sound: 'soft' });
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(readChosen()).toEqual({});
    expect(() => writeChosen({ stops: false })).not.toThrow();
  });

  it('takes over the sound level from before there were settings', () => {
    drawer.set('hon-kiem.sound', 'off');
    expect(readChosen()).toEqual({ sound: 'off' });
    writeChosen({ sound: 'full' });
    expect(readChosen()).toEqual({ sound: 'full' });
    drawer.clear();
    drawer.set('hon-kiem.sound', 'loud');
    expect(readChosen()).toEqual({});
  });
});

describe('a save from before there was one page for all modes', () => {
  const chosen = { quality: 'low', autoSlash: false, fieldMusic: 25, allyFx: 'soft', largeText: true, shake: 'off', keys: { dash: 'KeyZ' } };

  it('is read as it stands, whichever mode wrote it', () => {
    drawer.set(KEY, JSON.stringify({ version: 1, chosen }));
    expect(readChosen()).toEqual(chosen);
    expect(settingsOf(readChosen(), DEVICE)).toMatchObject(chosen);
  });

  it('keeps what a mode does not show when that mode writes', () => {
    drawer.set(KEY, JSON.stringify({ version: 1, chosen }));
    writeChosen({ ...readChosen(), quality: 'high', keys: { dash: 'KeyZ', volley: 'KeyG' } });
    expect(JSON.parse(drawer.get(KEY)!)).toEqual({ version: 1, chosen: { ...chosen, quality: 'high', keys: { dash: 'KeyZ', volley: 'KeyG' } } });
  });
});

describe('less motion', () => {
  it('sets the defaults, and he has the last word', () => {
    const calm = { quality: 'high', calm: true } as const;
    expect(settingsOf({}, calm)).toMatchObject({ shake: 'off', flashes: 'off', looks: false, stops: true });
    expect(settingsOf({ shake: 'full', looks: true }, calm)).toMatchObject({ shake: 'full', flashes: 'off', looks: true });
    expect(settingsOf({ flashes: 'off' }, DEVICE)).toMatchObject({ shake: 'full', flashes: 'off', looks: true });
  });

  it('offers every default among the choices', () => {
    for (const calm of [true, false]) for (const [field, value] of Object.entries(settingsOf({}, { quality: 'high', calm }))) expect(field === 'keys' ? [value] : ALLOWED[field as Field], field).toContain(value);
  });
});

describe('the page', () => {
  const every = Object.keys(settingsOf({}, DEVICE)).sort();
  /** The scenery keeps the shadow of all that stands still by itself, so there is nothing left to choose. */
  const offered = (field: string) => !flags.scenery || field !== 'staticShadows';

  it('has one entry for each setting: nothing is missing, and nothing is there twice', () => {
    expect(Object.keys(SETTINGS).sort()).toEqual(every);
    expect(Object.keys(ALLOWED).concat('keys').sort()).toEqual(every);
    for (const mode of MODES) {
      const fields = settingsIn(mode, true);
      expect(new Set(fields).size, mode).toBe(fields.length);
    }
    expect([...new Set(MODES.flatMap((mode) => settingsIn(mode, true)))].sort()).toEqual(every.filter(offered));
  });

  it('puts every one under a heading, but for the language above them and the keys below', () => {
    const loose = settingsIn('tower').filter((field) => !SETTINGS[field].part);
    expect(loose).toEqual(['language', 'keys']);
    for (const { part } of Object.values(SETTINGS)) if (part) expect(PARTS).toContain(part);
  });

  it('is in the tower what it has always been, in the same order', () => {
    const under = (part: string) => settingsIn('tower').filter((field) => SETTINGS[field].part === part);
    expect(under('fight')).toEqual(['autoSlash', 'stops', 'impact', 'slowdown', 'radar', 'precise', 'focusTarget', 'patterns', 'rumble', 'warning']);
    expect(under('picture')).toEqual(['quality', 'temporal', 'distantLod', 'inkFlow', 'weather', 'iceLut', 'staticShadows', 'targetFps', 'adaptive', 'masterySilks', 'finisher', 'accents', 'shake', 'looks', 'flashes'].filter(offered));
    expect(under('audio')).toEqual(['sound', 'output', 'music', 'effects']);
  });

  it('offers the open world what it goes by, and the arena the same', () => {
    const always = ['language', 'precise', 'patterns', 'rumble', 'warning', 'quality', 'temporal', 'targetFps', 'adaptive', 'looks', 'flashes', 'sound', 'output', 'effects', 'keys'];
    expect(settingsIn('world')).toEqual(always);
    expect(settingsIn('world', true).filter((field) => !always.includes(field))).toEqual(['shake', 'allyFx', 'largeText', 'fieldMusic', 'others']);
    for (const preview of [false, true]) expect(settingsIn('arena', preview)).toEqual(settingsIn('world', preview));
  });

  it('calls a setting by another name where it does something else', () => {
    expect(wordsOf('effects', 'tower')).toEqual({ label: 'settings.effects' });
    expect(wordsOf('effects', 'world')).toEqual({ label: 'worldSettings.effects' });
    expect(wordsOf('looks', 'arena').hint).toBeUndefined();
    expect(wordsOf('quality', 'world')).toEqual(wordsOf('quality', 'tower'));
  });
});

/** How a colour looks to whoever lacks the cones for red, or those for green, in linear light (Viénot 1999). */
const EYES: Record<string, readonly number[]> = {
  protan: [0.11238, 0.88762, 0, 0.11238, 0.88762, 0, 0.00401, -0.00401, 1],
  deutan: [0.29275, 0.70725, 0, 0.29275, 0.70725, 0, -0.02234, 0.02234, 1],
};

/** OKLab, in which distances are about as large as they look. */
function lab({ r, g, b }: Color, eye?: readonly number[]) {
  const [R, G, B] = eye ? [0, 3, 6].map((i) => Math.max(0, eye[i] * r + eye[i + 1] * g + eye[i + 2] * b)) : [r, g, b];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const apart = (a: Color, b: Color, eye?: readonly number[]) => Math.hypot(...lab(a, eye).map((v, i) => v - lab(b, eye)[i]));

describe('the colour of warnings', () => {
  it('changes for everybody who holds it', () => {
    const held = HOSTILE_COLOR;
    const before = held.getHex();
    setWarning('yellow');
    expect(held.getHex()).not.toBe(before);
    setWarning('vermilion');
    expect(held.getHex()).toBe(before);
  });

  it('is copied by nobody who would keep the old one', () => {
    const views = new URL('../src/render/', import.meta.url);
    const keep = readdirSync(views, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts') && /(HOSTILE_COLOR|COLORS\.hostile)\.(clone|getHex)|new Color\((HOSTILE_COLOR|COLORS\.hostile)/.test(readFileSync(new URL(file, views), 'utf8')));
    expect(keep).toEqual([]);
  });

  it('in yellow stands out from every ground, and from souls, for whoever cannot tell red from green', () => {
    for (const [name, eye] of Object.entries(EYES)) {
      const against = () => BIOME_ORDER.flatMap((biome) => [PALETTES[biome].leafA, PALETTES[biome].leafB, PALETTES[biome].waterShallow, PALETTES[biome].hemiGround]).map((ground) => apart(HOSTILE_COLOR, ground, eye));
      setWarning('vermilion');
      const red = Math.min(...against());
      setWarning('yellow');
      const yellow = Math.min(...against());
      expect(yellow, name).toBeGreaterThan(red);
      expect(apart(HOSTILE_COLOR, SOUL_COLOR, eye), name).toBeGreaterThan(0.2);
    }
  });

  it('is shown on the page of settings as it is in the game', () => {
    const css = readFileSync(new URL('../src/styles/settings.css', import.meta.url), 'utf8');
    for (const color of ALLOWED.warning) expect(css).toContain(`#${setWarning(color).getHexString()}`);
  });
});

it('defaults to the original picture and equalization and remembers explicit choices', () => {
  expect(settingsOf({}, DEVICE)).toMatchObject({ output: 'flat', accents: false });
  writeChosen({ output: 'phone', accents: true });
  expect(settingsOf(readChosen(), DEVICE)).toMatchObject({ output: 'phone', accents: true });
});
