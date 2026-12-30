/** Nhất Đao Lưỡng Đoạn, one stroke, two halves: tells which deaths were dealt by the edge of a blade, and how it went through. */
import type { CutForm, DamageSource, EnemyKind, GameEvent, LordKind } from '../game/types';

/** A plane through a body. `front` is the heading of the blow, and `roll` turns the plane about it: 0 lies flat, a quarter turn stands upright. */
export interface Cut {
  enemyId: number;
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  front: number;
  roll: number;
}

/** Seconds for which a body stands as if nothing had happened. */
export const STANDS = 0.07;

/** Lords fall in two only by the last stroke, a gate is no body, and the drowned woman goes back under the water in peace. */
const WHOLE: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['mada', 'warden', 'rival', 'dragon', 'giant', 'fox', 'gate']);
/** Not even by that: the dragon is too long to fall in two, the giant falls into all his bones, and the fox lies down. */
const UNDIVIDED: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['dragon', 'giant', 'fox']);

/** The ronin's three cuts as they are seen, a little steeper, so that one half slides off the other; and the one he draws. */
const KATANA = [-0.34, -0.6] as const;
/** The third by its form. A thrust runs them through, and nobody falls in two from that. */
const THIRD: Record<CutForm, number | null> = { fall: 1.12, thrust: null, whirl: -0.16, rise: 1.3 };
const DRAWN = -0.24;
/** One Flash, and the last stroke against a lord. */
const FLASH = -0.62;
const LAST = -0.5;

/** Cuts of one sort that come one after another do not all lie the same way. */
const vary = (id: number, least: number, most: number) => {
  const share = (id * 0.618) % 1;
  return (share < 0.5 ? -1 : 1) * (least + (most - least) * ((share * 7.3) % 1));
};

export class Severed {
  private roll: number | null = 0;
  private struck = 0;
  private source: DamageSource | null = null;
  private front = 0;
  /** The lord who serves him, and was called last. */
  private lord: LordKind = 'warden';

  /** Every event has to pass through here, in order. Returns the cut if this one is a body falling in two. `bare`: he has no blade himself, though a lord who serves him may have. */
  read(event: GameEvent, bare = false): Cut | null {
    if (event.type === 'guardRise') this.lord = event.kind;
    else if (event.type === 'slash') this.roll = bare ? null : event.drawn ? DRAWN : event.combo === 2 ? THIRD[event.form] : KATANA[event.combo];
    else if (event.type === 'hit') {
      this.struck = event.enemyId;
      this.source = event.source;
      this.front = Math.atan2(event.dirX, event.dirZ);
    } else if (event.type === 'lastStroke' && !bare && !UNDIVIDED.has(event.kind)) {
      const { enemyId, kind, x, y, z, dirX, dirZ } = event;
      return { enemyId, kind, x, y, z, front: Math.atan2(dirX, dirZ), roll: LAST };
    } else if (event.type === 'kill' && event.enemyId === this.struck && !WHOLE.has(event.kind)) {
      const roll = this.rollOf(event.enemyId);
      const { enemyId, kind, x, y, z } = event;
      if (roll !== null) return { enemyId, kind, x, y, z, front: this.front, roll };
    }
    return null;
  }

  private rollOf(id: number): number | null {
    switch (this.source) {
      case 'katana':
        return this.roll;
      case 'issen':
        return FLASH;
      case 'parry':
        return vary(id, 0.6, 0.9);
      case 'crescent':
        return vary(id, 0.24, 0.42);
      case 'slash':
        return vary(id, 0.35, 1);
      // One blow for all of them, or one for each. The dragon tosses them, and the giant crushes them.
      case 'guard':
        return this.lord === 'warden' ? vary(id, 0.05, 0.24) : this.lord === 'rival' ? vary(id, 0.4, 0.9) : null;
      default:
        return null;
    }
  }
}
