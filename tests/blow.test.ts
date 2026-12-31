/** With which blow somebody has felled him, told from what the fight shows in that tick. */
import { describe, expect, it } from 'vitest';
import { ALL_BLOWS, blowIn, type Blow } from '../src/engine/blow';
import { BIOME_ORDER } from '../src/game/config';
import type { AttackId, Bane, CallingId, EnemyKind, EnemyState, GameEvent, ProjectileState, ShockwaveState, SimState } from '../src/game/types';
import english from '../src/i18n/en/escapes';
import vietnamese from '../src/i18n/vi/escapes';
import { playRun } from './bot';

type Fight = Pick<SimState, 'enemies' | 'player' | 'shockwaves'>;
const foe = (kind: EnemyKind, attack: AttackId | null, anim: EnemyState['anim'] = 'attack') => ({ kind, attack, anim }) as EnemyState;
const ring = (x: number, radius: number) => ({ x, z: 0, radius, width: 0.8, hostile: true }) as ShockwaveState;
const fight = (enemies: EnemyState[], shockwaves: ShockwaveState[] = []) => ({ enemies, shockwaves, player: { x: 0, z: 0 } }) as unknown as Fight;
const struck = (by: Bane): GameEvent[] => [{ type: 'playerHit', by, damage: 9, dirX: 0, dirZ: 1 }, { type: 'playerDeath' }];
const shot = (kind: ProjectileState['kind'], x: number): GameEvent => ({ type: 'projectileEnd', kind, x, y: 1, z: 0 });

describe('the blow that has felled him', () => {
  it('is told only in the tick he falls in', () => {
    const giant = fight([foe('giant', 'art')]);
    expect(blowIn(struck('giant').slice(0, 1), giant)).toBeNull();
    expect(blowIn([], giant)).toBeNull();
    expect(blowIn(struck('giant'), giant)).toBe('giantCage');
  });

  it('is what they are doing, or have just done', () => {
    expect(blowIn(struck('rival'), fight([foe('rival', 'iai')]))).toBe('rivalRush');
    expect(blowIn(struck('fox'), fight([foe('fox', 'pounce', 'recover')]))).toBe('foxLeap');
    // What it only raises its hand for has struck nobody yet.
    expect(blowIn(struck('rival'), fight([foe('rival', 'cut', 'windup')]))).toBe('rival');
  });

  it('is a shot that has ended on him, whatever they are doing by then', () => {
    const busy = fight([foe('giant', 'palm')]);
    expect(blowIn([...struck('giant'), shot('skull', 0.4)], busy)).toBe('giantSkulls');
    expect(blowIn([...struck('giant'), shot('skull', 6)], busy)).toBe('giantPalm');
    expect(blowIn([...struck('giant'), shot('foxfire', 0.4)], busy)).toBe('giantPalm');
  });

  it('is a ring that runs through him', () => {
    expect(blowIn(struck('warden'), fight([foe('warden', null, 'idle')], [ring(5, 5)]))).toBe('wardenLeap');
    expect(blowIn(struck('warden'), fight([foe('warden', null, 'idle')], [ring(5, 2)]))).toBe('warden');
  });

  it('says no more than whose it was where there is a doubt', () => {
    expect(blowIn(struck('giant'), fight([foe('giant', 'dig')], [ring(5, 5)]))).toBe('giant');
    expect(blowIn(struck('giant'), fight([foe('giant', 'palm')], [ring(5, 5)]))).toBe('giantPalm');
    expect(blowIn(struck('fox'), fight([]))).toBe('fox');
    for (const bane of ['sky', 'army', 'husk'] as const) expect(blowIn(struck(bane), fight([foe('husk', 'claw')]))).toBe(bane);
  });

  it('has a line of its own in both languages, short enough for a phone', () => {
    for (const blow of ALL_BLOWS) for (const lines of [english, vietnamese]) expect(lines).toHaveProperty(blow);
    for (const lines of [english, vietnamese]) for (const line of Object.values(lines)) expect(line.length, line).toBeLessThanOrEqual(112);
  });

  it('is known after every run of somebody who has just begun', () => {
    const lords = new Set<Bane>(['warden', 'rival', 'dragon', 'giant', 'fox']);
    const told = (['sword', 'fist', 'seal'] satisfies CallingId[]).flatMap((calling) =>
      [92001, 92002].map((seed) => {
        let blow: Blow | null = null;
        let by: Bane | null = null;
        playRun({
          seed, calling, skill: { reaction: 0.42, awareness: 0.3 }, biome: BIOME_ORDER[seed % BIOME_ORDER.length], maxSeconds: 1200, inspect: false,
          onTick({ state }, events) {
            for (const event of events) if (event.type === 'playerHit' || event.type === 'drain') by = event.by;
            blow = blowIn(events, state) ?? blow;
          },
        });
        return { by, blow };
      }),
    );
    for (const { by, blow } of told) {
      expect(blow).not.toBeNull();
      if (by && lords.has(by)) expect(ALL_BLOWS.has(blow!)).toBe(true);
      else expect(blow).toBe(by);
    }
  }, 60_000);
});
