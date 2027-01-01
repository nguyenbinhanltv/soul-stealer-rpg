/** Keeps count of who hurts whom, and how fast. It only listens to what the simulation reports. */
import type { CraftFoe } from '../game/workshops/types';
import type { AttackId, Bane, DamageSource, EnemyKind, GameEvent, SimState } from '../game/types';

/** Sums over the last few seconds, by name. */
export class Recent<K> {
  /** Seconds a slot covers, and how many there are. The one being filled is among them. */
  private static readonly SLOT = 0.5;
  private static readonly SLOTS = 10;
  private readonly rows = new Map<K, number[]>();
  private clock = 0;
  private slot = 0;

  clear(): void {
    this.rows.clear();
    this.clock = this.slot = 0;
  }

  advance(seconds: number): void {
    const { SLOT, SLOTS } = Recent;
    this.clock += seconds;
    const now = Math.floor(this.clock / SLOT);
    // After a long gap one round clears everything.
    for (let left = Math.min(SLOTS, now - this.slot); left > 0; left--) for (const row of this.rows.values()) row[(now - left + 1) % SLOTS] = 0;
    this.slot = now;
  }

  add(key: K, amount: number): void {
    let row = this.rows.get(key);
    if (!row) this.rows.set(key, (row = new Array<number>(Recent.SLOTS).fill(0)));
    row[this.slot % Recent.SLOTS] += amount;
  }

  /** How much of each a second, the most first. */
  rates(): [K, number][] {
    const { SLOT, SLOTS } = Recent;
    const span = Math.max(SLOT, Math.min(this.clock, (SLOTS - 1) * SLOT + this.clock - this.slot * SLOT));
    return [...this.rows]
      .map(([key, row]): [K, number] => [key, row.reduce((sum, amount) => sum + amount, 0) / span])
      .filter(([, rate]) => rate > 0)
      .sort(([, a], [, b]) => b - a);
  }
}

/** What became of him: whose blow was the last, and who took the most from him, as a share of all he has lost. */
export interface Downfall {
  readonly by: Bane;
  readonly worst: Bane;
  /** Keep the base kind for old readers and localise the actual attacker on new pages. */
  readonly byCraft?: CraftFoe;
  readonly worstCraft?: CraftFoe;
  readonly share: number;
}

/** An attack that is coming. */
export interface Windup {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly attack: AttackId;
  /** Seconds until it is released. */
  readonly left: number;
}

export class Ledger {
  /** What each has taken from him in this run. */
  private readonly harm = new Map<Bane | CraftFoe, { by: Bane; craft?: CraftFoe; damage: number }>();
  private last: Bane | CraftFoe | null = null;
  /** What he deals out, and by what means. */
  private readonly dealt = new Recent<DamageSource>();

  capture(){
    const data=structuredClone(this);
    return ()=>{
      const saved=structuredClone(data);
      this.harm.clear();
      for(const [kind,n] of saved.harm)this.harm.set(kind,n);
      Object.assign(this.dealt,saved.dealt);
      this.last=saved.last;
    };
  }

  onEvent(event: GameEvent): void {
    switch (event.type) {
      case 'runStart':
        this.harm.clear();
        this.last = null;
        this.dealt.clear();
        break;
      case 'playerHit':
      case 'drain': {
        const craft = event.type === 'playerHit' ? event.workshopFoe : undefined;
        const key = craft ?? event.by;
        const cause = this.harm.get(key) ?? { by: event.by, craft, damage: 0 };
        cause.damage += event.damage;
        this.harm.set(key, cause);
        this.last = key;
        break;
      }
      case 'hit':
        this.dealt.add(event.source, event.damage);
        break;
      default:
        break;
    }
  }

  /** `simDt`: seconds of the fight, which stands still while a blow lands. */
  advance(simDt: number): void {
    this.dealt.advance(simDt);
  }

  /** Damage a second over the last five. */
  get rates(): [DamageSource, number][] {
    return this.dealt.rates();
  }

  /** What he has suffered so far, the worst first. */
  get suffered(): [Bane, number][] {
    const totals = new Map<Bane, number>();
    for (const { by, damage } of this.harm.values()) totals.set(by, (totals.get(by) ?? 0) + damage);
    return [...totals].sort(([, a], [, b]) => b - a);
  }

  get downfall(): Downfall | null {
    if (!this.last) return null;
    const last = this.harm.get(this.last)!;
    const suffered = [...this.harm.values()].sort((a, b) => b.damage - a.damage);
    const worst = suffered[0];
    return {
      by: last.by,
      worst: worst.by,
      ...(last.craft && { byCraft: last.craft }),
      ...(worst.craft && { worstCraft: worst.craft }),
      share: worst.damage / suffered.reduce((sum, entry) => sum + entry.damage, 0),
    };
  }
}

/** Every attack that is being wound up, the next one first. */
export const windupsOf = ({ enemies }: Pick<SimState, 'enemies'>): Windup[] =>
  enemies
    .flatMap(({ id, kind, anim, attack, animTime, animDuration }) => (anim === 'windup' && attack ? [{ id, kind, attack, left: Math.max(0, animDuration - animTime) }] : []))
    .sort((a, b) => a.left - b.left);
