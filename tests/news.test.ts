/** The one place for news over a fight, and the numbers beside it. */
import { describe, expect, it } from 'vitest';
import { NOTHING, queued, READ_MS, SCENES, staysFor, type Queue } from '../src/ui/hud/queue';
import { secondsLeft } from '../src/ui/format';
import type { HudBanner } from '../src/ui/store';

let ids = 0;
const news = (kind: HudBanner['kind']): HudBanner => ({ id: ++ids, kind, title: kind, sub: '' });
const told = (...said: [HudBanner, number][]) => said.reduce<Queue>((queue, [banner, at]) => queued(queue, { type: 'show', banner, at }), NOTHING);
const kinds = ({ now, next }: Queue) => [now, ...next].map((banner) => banner?.kind);

describe('the news of a fight', () => {
  it('waits for its turn, and is told once', () => {
    const [rank, blade] = [news('rank'), news('blade')];
    const queue = told([rank, 0], [blade, 500], [rank, 600], [blade, 700]);
    expect(kinds(queue)).toEqual(['rank', 'blade']);
    const after = queued(queue, { type: 'over', id: rank.id, at: READ_MS });
    expect(after).toEqual({ now: blade, since: READ_MS, next: [] });
    // A clock that ends too late ends nothing.
    expect(queued(after, { type: 'over', id: rank.id, at: 9000 })).toBe(after);
    expect(queued(after, { type: 'clear' })).toBe(NOTHING);
  });

  it('tells of the floor at once, and of what he had no time to read after it', () => {
    expect(kinds(told([news('relic'), 0], [news('wave'), 800]))).toEqual(['wave', 'relic']);
    expect(kinds(told([news('relic'), 0], [news('wave'), READ_MS]))).toEqual(['wave']);
    expect(kinds(told([news('wave'), 0], [news('phase'), 800]))).toEqual(['phase']);
  });

  it('never lets much pile up, and only names the formation he ends with', () => {
    const many = told(...(['rank', 'blade', 'merge', 'blessing', 'toll', 'wheel'] as const).map((kind, i): [HudBanner, number] => [news(kind), i]));
    expect(kinds(many)).toEqual(['rank', 'blessing', 'toll', 'wheel']);
    const last = news('formation');
    expect(told([news('formation'), 0], [last, 100])).toEqual({ now: last, since: 100, next: [] });
    expect(kinds(told([news('rank'), 0], [news('formation'), 1], [last, 2]))).toEqual(['rank', 'formation']);
  });

  it('leaves scenes to the headline', () => {
    for (const kind of SCENES) expect(told([news(kind), 0])).toBe(NOTHING);
  });

  it('gives way sooner if more is to come, but not before it can be read', () => {
    const alone = told([news('rank'), 1000]);
    expect(staysFor(alone, 5000, 2000)).toBe(4000);
    const crowded = queued(alone, { type: 'show', banner: news('blade'), at: 2000 });
    expect(staysFor(crowded, 5000, 2000)).toBe(READ_MS - 1000);
    expect(staysFor(crowded, 5000, 60_000)).toBe(0);
  });
});

it('counts a rest in whole seconds, and the last one in tenths', () => {
  expect([4.2, 1.0001, 1, 0.96, 0.31, 0.3, 0.02].map(secondsLeft)).toEqual([5, 2, 1, 1, 0.4, 0.3, 0.1]);
});
