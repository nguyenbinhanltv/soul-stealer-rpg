/** Whoever has put a page away is not back at the controls yet, least of all with a thumb that has pressed a button in the middle of the glass. */

/** Seconds that a fight waits for him at most. */
export const REGRIP = 1.5;

export class Regrip {
  /** Seconds until the fight goes on without him. */
  private left = 0;

  get waits(): boolean {
    return this.left > 0;
  }

  begin(): void {
    this.left = REGRIP;
  }

  end(): void {
    this.left = 0;
  }

  /** True once, when it is over. `back`: there is a hand on the controls. */
  advance(dt: number, back: boolean): boolean {
    if (!this.waits) return false;
    this.left = back ? 0 : Math.max(0, this.left - dt);
    return !this.waits;
  }
}
