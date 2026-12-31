import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { agenda } from '../../src/world/agenda';
import { freshHero } from '../../src/world/build';
import { callingOf, callings } from '../../src/world/callings';
import { enabled, features, journeyCommand, unlock, type Feature } from '../../src/world/journey';
import type { Frame, Pose } from '../../src/world/protocol';
import { places } from '../../src/world/shore';
import { localActions } from '../../src/ui/WorldPanels';

/** What the public server has switched on. */
const value = readFileSync('deploy/k3s/app.yaml', 'utf8').match(/name: WORLD_FEATURES, value: "([^"]*)"/)?.[1] ?? '';
// `account` and `tower` are switches of the server alone, no fighter knows of them.
const flags = value.split(',').filter((f) => f && !['account', 'tower'].includes(f)) as Feature[];

it('switches on only what exists, with what it needs', () => {
  expect(features.filter((f) => flags.includes(f))).toHaveLength(flags.length);
  if (flags.length) expect(flags).toContain('realm');
});

it('takes in whoever played before, with everything they earned', () => {
  const h = freshHero('An');
  h.xp = 32;
  const before = structuredClone(h);
  unlock(h, flags, h.xp);
  expect(h).toMatchObject(before);
  expect(callingOf(h)).toBe('sword');
  const stone = { ...places.shrine, area: 'shore' as const };
  const near = localActions({
    hero: h,
    frame: { area: 'shore', winter: false, camps: [], gate: { phase: 'ready', left: 0 } } as unknown as Frame,
    self: { ...stone, id: 'a', kind: 'ronin' } as unknown as Pose,
  }).map(([id]) => id);
  expect(near.includes('calling')).toBe(enabled(h, 'classes'));
  if (!enabled(h, 'classes')) return;
  for (const to of ['fist', 'seal', 'sword'] as const) {
    journeyCommand(h, stone, 'class:' + to, 1);
    expect(callingOf(h)).toBe(to);
  }
  expect(h.xp).toBe(32);
});

it('never sends anybody to a page that is still closed', () => {
  const open: Record<string, Feature | undefined> = {
    ...{ forge: undefined, realm: 'realm', merits: 'realm', story: 'story', workshop: 'gear', professions: 'jobs' },
    ...{ arts: 'arts', stable: 'pets', runs: 'runs', memories: 'story', teaching: 'teaching', market: 'market' },
  };
  for (const calling of callings)
    for (let xp = 0; xp <= 219000; xp += xp < 3000 ? 61 : 1777)
      for (let passed = 0; passed <= [12000, 33000, 108000].filter((n) => n <= xp).length; passed++) {
        const h = freshHero('An');
        Object.assign(h, { xp, calling, rootKnown: xp >= 40 });
        unlock(h, flags, 0);
        if (h.journey) h.journey.book.passed = passed;
        const steps = agenda(h, 1);
        if (enabled(h, 'realm')) expect(steps.length, calling + '/' + xp).toBeGreaterThan(0);
        for (const { page, title } of steps)
          if (page && open[page]) expect(enabled(h, open[page]), calling + '/' + xp + ' ' + title).toBe(true);
      }
});
