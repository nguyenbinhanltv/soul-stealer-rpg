import { act, createElement as h, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { heatOf } from '../src/engine/worth';
import { DEFAULTS, flags } from '../src/flags';
import { CALLINGS } from '../src/game/callings';
import { SOUL } from '../src/game/config';
import type { CallingId } from '../src/game/types';
import { speakers } from '../src/i18n';
import { Hud } from '../src/ui/hud/Hud';
import { Hints, inWords } from '../src/ui/notices';
import { hud, INITIAL_HUD } from '../src/ui/store';
import { Field } from './field';
import { stage } from './world/stage';

const ALL = Object.keys(CALLINGS) as CallingId[];
const game: ComponentProps<typeof Hud>['game'] = new Proxy({} as ComponentProps<typeof Hud>['game'], { get: (_, key) => (key === 'input' ? game : () => {}) });

describe('his fervor', () => {
  it.each(ALL)('makes the blows of a %s as much harder and faster as his page says', (calling) => {
    const at = (fervor: number) => {
      const field = new Field();
      field.sim.startRun({ seed: 1, biome: 'spring', calling });
      field.state.wave.timer = Number.MAX_SAFE_INTEGER;
      field.state.soul.fervor = fervor;
      field.tap();
      // It has cooled a little within that tick.
      const { damageMul, attackSpeed } = field.state.player;
      return { damageMul, attackSpeed, ...heatOf(field.state.soul.fervor) };
    };
    const cold = at(0);
    expect(cold.damage + cold.speed).toBe(0);
    for (const fervor of [0.3, 0.7, 1]) {
      const warm = at(fervor);
      expect(warm.damageMul / cold.damageMul - 1).toBeCloseTo(warm.damage, 2);
      expect(warm.attackSpeed / cold.attackSpeed - 1).toBeCloseTo(warm.speed, 2);
    }
    expect(heatOf(1)).toEqual({ damage: SOUL.damage, speed: SOUL.attackSpeed });
  });

  it('is explained once in a run, to every calling', () => {
    const hints = new Hints();
    for (const calling of ALL) {
      hints.clear(calling);
      const notice = hints.give('heat')!;
      expect([inWords(speakers.en, notice.title), inWords(speakers.vi, notice.title)]).toEqual(['Fervor', 'Nhiệt']);
      expect(hints.give('heat')).toBeNull();
    }
  });
});

describe('the ring round his face', () => {
  let there: Awaited<ReturnType<typeof stage>>;
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    Object.assign(flags, { hub: true });
  });
  afterEach(async () => {
    await there.leave();
    Object.assign(flags, DEFAULTS);
    hud.set(INITIAL_HUD);
    vi.unstubAllGlobals();
  });
  const rings = () => there.each('svg').filter((node) => node.getAttribute('class') === 'hub-heat');
  const told = () => [...there.each('svg'), ...there.each('DIV')].filter((node) => node.getAttribute('role') === 'meter' && node.getAttribute('aria-label') === 'Fervor');

  for (const calling of ALL)
    for (const touch of [false, true])
      it(`fills with it for a ${calling}, ${touch ? 'under two thumbs' : 'on a desk'}, and is told of once`, async () => {
        hud.set({ ...INITIAL_HUD, screen: 'playing', hand: { ...INITIAL_HUD.hand, calling } });
        there = await stage(() => h(Hud, { game, active: true, touch }));
        for (const [fervor, now, full] of [[0, '0', 'false'], [0.346, '34', 'false'], [0.96, '96', 'true'], [1, '100', 'true']] as const) {
          await act(async () => hud.set({ fervor }));
          const [ring, ...more] = rings();
          expect(more).toEqual([]);
          expect([ring.getAttribute('aria-valuenow'), ring.getAttribute('data-full')]).toEqual([now, full]);
          expect(told()).toEqual([ring]);
        }
      });

  it('is not there without the switch', async () => {
    Object.assign(flags, { heat: false });
    there = await stage(() => h(Hud, { game, active: true, touch: false }));
    expect(rings()).toEqual([]);
    expect(told()).toHaveLength(1);
  });
});
