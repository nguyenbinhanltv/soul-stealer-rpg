/** Fixed sets of short-lived things, so nothing is allocated while playing. */

export interface Timed {
  born: number;
  life: number;
}

export class Pool<T extends Timed> {
  readonly items: readonly T[];

  constructor(size: number, make: () => T) {
    this.items = Array.from({ length: size }, () => {
      const item = make();
      item.born = -1e6;
      return item;
    });
  }

  /** Hands out a free item, or the one closest to its end when all are busy. */
  take(now: number, life: number): T {
    let best = this.items[0];
    let bestLeft = Infinity;
    for (const item of this.items) {
      const left = item.born + item.life - now;
      if (left < bestLeft) {
        best = item;
        bestLeft = left;
      }
    }
    best.born = now;
    best.life = life;
    return best;
  }
}

/** Progress of a pooled item, 0 to 1, or -1 while it is not alive. */
export const progress = (item: Timed, now: number): number => {
  const t = (now - item.born) / item.life;
  return t >= 0 && t < 1 ? t : -1;
};
