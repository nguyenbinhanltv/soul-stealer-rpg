import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { seasonAt } from '../../src/render/season';
import { Chart, CHANNEL, SEASONS } from '../../src/ui/Chart';
import { constrain, lakePlaces, marks, pt } from '../../src/world/shore';

const draw = (area: 'shore' | 'lake', winter: boolean, iceOpen = true) => renderToStaticMarkup(h(Chart, { area, winter, iceOpen }));

it('has its seasons where the ground has them', () => {
  const { summer, autumn } = SEASONS;
  expect([seasonAt(summer - 0.1, 90), seasonAt(summer + 0.1, 90)]).toEqual(['summer', 'spring']);
  expect([seasonAt(0, autumn - 0.1), seasonAt(0, autumn + 0.1)]).toEqual(['autumn', 'spring']);
});

it('draws water where nobody can walk, and a way over it only while there is one', () => {
  // The rules put whoever steps into the water back on the bank he is nearer to.
  for (const z of [CHANNEL.from + 0.1, CHANNEL.to - 0.1]) {
    const p = pt(-100, z);
    constrain(p, 'lake', false);
    expect([CHANNEL.from, CHANNEL.to]).toContain(p.z);
  }
  const way = (x: number) => `<rect x="${x - 5}" y="${CHANNEL.from}"`;
  expect(draw('lake', false)).toContain(way(lakePlaces.crossing.x));
  expect(draw('lake', true)).toContain(way(lakePlaces.ice.x));
  expect(draw('lake', true, false)).not.toContain(way(lakePlaces.ice.x));
});

it('marks every place, but not the way that is closed in this season', () => {
  const rings = (markup: string) => [...markup.matchAll(/<circle cx="(-?\d+)" cy="(-?\d+)" r="(3.6|1.9|7)"/g)].map(([, x, z]) => x + ',' + z);
  const { dock: _dock, forge: _forge, dummy: _dummy, ...places } = marks('shore');
  expect(rings(draw('shore', false)).sort()).toEqual(Object.values(places).map((p) => p.x + ',' + p.z).sort());
  const ice = lakePlaces.ice.x + ',' + lakePlaces.ice.z;
  expect(rings(draw('lake', true))).toContain(ice);
  expect(rings(draw('lake', false))).not.toContain(ice);
});
