/** Fixed sets of short-lived things, so nothing is allocated while playing. */

export interface Timed {
  born: number;
  life: number;
}

/**
 * Whose effect is being set off right now. What others do may cut short something of theirs, but never something of the
 * player's own, so his are seen whole however many fight beside him. Whoever sets it sets it back.
 */
export const whose = { own: true };

let taken: Timed[] | undefined;
/** Whatever is handed out while this draws. */
export function takenBy(draw: () => void): readonly Timed[] {
  const all: Timed[] = [];
  taken = all;
  draw();
  taken = undefined;
  return all;
}

/** Longer than anything lives: what is his own gives way only after everything else. */
const LATER = 1e6;

export class Pool<T extends Timed> {
  readonly items: readonly T[];
  private readonly his: boolean[];
  /** Handed out when there is no place for others. It is in no list, so nobody draws it. */
  private readonly spare: T;

  constructor(size: number, make: () => T) {
    this.items = Array.from({ length: size }, () => {
      const item = make();
      item.born = -1e6;
      return item;
    });
    this.his = this.items.map(() => false);
    this.spare = make();
  }

  /** Hands out a free item, or the one closest to its end when all are busy. */
  take(now: number, life: number): T {
    let at = -1;
    let bestLeft = Infinity;
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      let left = item.born + item.life - now;
      if (left > 0 && this.his[i]) {
        if (!whose.own) continue;
        left += LATER;
      }
      if (left < bestLeft) {
        at = i;
        bestLeft = left;
      }
    }
    const best = at < 0 ? this.spare : this.items[at];
    if (at >= 0) this.his[at] = whose.own;
    best.born = now;
    best.life = life;
    taken?.push(best);
    return best;
  }
}

/** Progress of a pooled item, 0 to 1, or -1 while it is not alive. */
export const progress = (item: Timed, now: number): number => {
  const t = (now - item.born) / item.life;
  return t >= 0 && t < 1 ? t : -1;
};
