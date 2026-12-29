/**
 * Moves somebody else evenly from one word of the region to the next. Closing in on every new place faster at first and
 * then slower, he would surge fifteen times a second, and his legs with him.
 */
import { MathUtils } from 'three';

/** How many of the usual waits he takes to where he was seen last. The rest of one is there for a word that comes late. */
const WAITS = 1.5;
/** Seconds between two words, at the least and at the most: some come early, and nobody waits for a lost one. */
const SHORTEST = 1 / 60;
const LONGEST = 0.15;

export class Glide {
  private heard = -Infinity;
  private usual = 1 / 15;
  private left = 0;

  /** The share of the way to his last known place that he goes in `dt` seconds. `heard` tells when the last word came, in seconds. */
  share(dt: number, heard: number): number {
    if (heard !== this.heard) {
      const wait = MathUtils.clamp(heard - this.heard, SHORTEST, LONGEST);
      if (this.heard > -Infinity) this.usual += (wait - this.usual) * 0.1;
      this.heard = heard;
      this.left = this.usual * WAITS;
    }
    const share = this.left > dt ? dt / this.left : 1;
    this.left -= dt;
    return share;
  }
}
