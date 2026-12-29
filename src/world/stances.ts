/** How an enemy loses its stance to those who have all their skills, and shows an opening then. */
import { getUp, goDown } from './downs';
import { isLord } from './lords';
import { HZ } from './protocol';
import type { Mob } from './zone';

export const stance = {
  /** What it takes, in the damage of blows without any gear. A perfect guard takes all of it from the small ones, and as much as
   * `guard` from a lord. */
  whole: { husk: 42, wisp: 32, brute: 95, warden: 300, dummy: 60, lord: 300 },
  guard: 90,
  /** It is whole again after so long without a blow. */
  mends: 3 * HZ,
  /** Ticks for which it is open, and then those in which nothing opens it again. */
  open: { small: 60, lord: 90 },
  calm: 6 * HZ,
  /** Ticks after a fall or a stagger, once it stands, in which nothing throws it down again. */
  steady: 3 * HZ,
} as const;

type State = { worn: number; last: number; open: number; calm: number; free: number; steady: number };

/** One clock per incarnation. It is not kept over a restart. */
export class Stances {
  private readonly states = new WeakMap<Mob, State>();
  private of(m: Mob) {
    let s = this.states.get(m);
    if (!s) this.states.set(m, (s = { worn: 0, last: 0, open: 0, calm: 0, free: 0, steady: 0 }));
    return s;
  }
  /** For how many ticks more its stance is broken. */
  open(m: Mob, t: number) {
    const s = this.states.get(m);
    return s && m.hp > 0 && s.open > t ? s.open - t : 0;
  }
  /** Takes so much of it. True when that breaks it. */
  wear(m: Mob, much: number, lord: boolean, t: number) {
    if (m.kind === 'gate' || m.hp <= 0) return false;
    const s = this.of(m);
    if (t < s.calm) return false;
    if (t - s.last > stance.mends) s.worn = 0;
    s.last = t;
    s.worn += much;
    if (s.worn < stance.whole[lord || isLord(m.kind) ? 'lord' : m.kind]) return false;
    s.worn = 0;
    s.open = t + stance.open[lord ? 'lord' : 'small'];
    s.calm = s.open + stance.calm;
    // A lord ends what he has begun and only then stands there. The others are shaken out of it.
    if (!lord && m.kind !== 'dummy') this.shake(m, t, s.open);
    m.next = Math.max(m.next, s.open);
    return true;
  }
  /** Throws one of the small ones down, and shakes one that is too heavy for that. */
  fell(m: Mob, lord: boolean, t: number) {
    const s = this.of(m);
    if (lord || m.kind === 'gate' || m.kind === 'dummy' || m.hp <= 0 || t < s.steady) return;
    const body = { anim: m.anim, until: m.until, free: s.free, steady: s.steady };
    goDown(body, m.kind === 'brute' ? 'stagger' : 'fall', t, stance.steady);
    Object.assign(s, { free: body.free, steady: body.steady });
    this.shake(m, t, body.until, body.anim);
    m.next = Math.max(m.next, body.free + HZ / 2);
  }
  /** On every tick before it does anything. */
  step(m: Mob, t: number) {
    const s = m.anim === 'fall' ? this.states.get(m) : undefined;
    if (!s) return;
    const body = { anim: m.anim, until: m.until, free: s.free, steady: s.steady, immune: 0 };
    getUp(body, t);
    m.anim = body.anim;
    m.until = body.until;
  }
  private shake(m: Mob, t: number, until: number, anim = 'stagger') {
    // Whoever lies there does not stagger.
    if (anim === 'stagger' && (m.anim === 'fall' || m.anim === 'get_up') && m.until > t) return;
    m.warn = 0;
    m.anim = anim;
    m.until = until;
  }
}
