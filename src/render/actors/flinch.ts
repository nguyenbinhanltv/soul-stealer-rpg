/** How brightly a body lights up under a blow: fully for a fresh one, faintly for those that follow at once. */

/** Seconds without a blow after which the next one is fresh, and the share of the flash left to those that come sooner. */
const REST = 0.3;
const AGAIN = 0.4;

export class Flinch {
  /** The share of every flash that is drawn. In a picture they fade, or whoever was just struck would be a white shape in it. */
  static share = 1;

  /** The flash the simulation reports, how long ago it last rose, and how much of it to show. */
  private struck = 0;
  private since = REST;
  private freshness = 0;

  reset(): void {
    this.struck = 0;
    this.since = REST;
  }

  /** Takes the flash as the simulation has it, 0 to 1, and returns how much of it to draw. */
  update(flash: number, dt: number): number {
    this.since += dt;
    if (flash > this.struck) {
      this.freshness = this.since < REST ? AGAIN : 1;
      this.since = 0;
    }
    this.struck = flash;
    return this.freshness * flash ** 2 * Flinch.share;
  }
}
