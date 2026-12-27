/** Shed distant detail first. Keep existing parties, telegraphs and player input live. */
export class RegionalLoad {
  private since?: number;
  private cool?: number;
  limited = false;
  observe(now: number, cpu: number, tick: number, queue: number) {
    if (cpu > 0.7 || tick > 12 || queue > 200) {
      this.cool = undefined;
      this.since ??= now;
      if (now - this.since >= 300000) this.limited = true;
    } else {
      this.since = undefined;
      this.cool ??= now;
      if (now - this.cool >= 30000) this.limited = false;
    }
    return this.limited;
  }
}
