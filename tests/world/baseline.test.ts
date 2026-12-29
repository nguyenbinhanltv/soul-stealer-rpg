import { expect, it } from 'vitest';
import { createSim } from '../../src/game/sim';
import { outcomeOf } from '../../src/game/replay';
import { playTape } from '../../src/game/tape';
import reference from '../fixtures/world/ordinary.json';
import { Field } from '../field';

// Captured on the unmodified arena at 7540686 with recorded(createSim()).
// Keep the original tape, including the player's death, independent of current bot decisions.
it('retains the original arena contact timings and result on every replay', () => {
  const bytes = Buffer.from(reference.base64, 'base64');
  for (let run = 0; run < 3; run++) {
    const sim = createSim();
    const events: Record<string, number> = {};
    let tick = 0;
    playTape(sim, bytes, reference.seed, () => {
      tick++;
      for (const event of sim.drainEvents()) {
        if (Object.hasOwn(reference.events, event.type)) events[event.type] ??= tick;
      }
    });
    expect(tick).toBe(reference.ticks);
    expect(sim.state.phase).toBe(reference.phase);
    expect(events).toEqual(reference.events);
    const { details: { calling, ...details }, ...result } = outcomeOf(sim.state);
    expect({ ...result, details }).toEqual(reference.outcome);
    // There was nobody else yet.
    expect(calling).toBe('sword');
  }
});

// Arena controls for the farming model. Keep its clock independent from the
// shared region. No travel time, upgrades, volleys, dashes or extra spawns.
function cluster(autoSlash: boolean) {
  const f = new Field({ seed: reference.seed });
  const p = f.state.player;
  Object.assign(p, { x: 0, z: 0, facing: Math.PI, home: false, autoSlash });
  const foes = [f.enemy('husk', -1.5, -2), f.enemy('husk', 1.5, -2), f.enemy('husk', 0, -2.5), f.enemy('wisp', 0, -5)];
  const distance = (foe: (typeof foes)[number]) => Math.hypot(p.x - foe.x, p.z - foe.z);
  const falls: number[] = [];
  for (let t = 1; t <= 1800; t++) {
    const nearest = foes.filter((e) => e.hp > 0).sort((a, b) => distance(a) - distance(b))[0];
    if (!nearest) break;
    const d = distance(nearest);
    f.tap({
      moveX: d > 1.6 ? (nearest.x - p.x) / d : 0,
      moveZ: d > 1.6 ? (nearest.z - p.z) / d : 0,
      slash: !autoSlash && t % 12 === 1,
    });
    while (falls.length < f.state.stats.kills) falls.push(t);
  }
  return falls;
}

it('reproduces a three-Husk and one-Wisp arena pack with either input mode', () => {
  for (let run = 0; run < 3; run++) {
    expect(cluster(false)).toEqual([54, 56, 97, 119]);
    expect(cluster(true)).toEqual([60, 63, 159, 208]);
  }
});
