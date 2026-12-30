import { moves } from './callings';
import { tables } from './crafts/craft';
import type { Marks } from './frames';
import { combos, jolt, moveOf } from './moves';
import type { Lead } from './prediction';
import { blowOf, type Effect, type Pose } from './protocol';
import { offset, type Point } from './shore';

/** So many frames late a stage may still be shown. A slow machine leaves some out. */
const LATE = 8;

/** What the region will say of the cut somebody is in, once it has been struck. */
export function swung({ anim, calling, face }: Pick<Pose, 'anim' | 'calling' | 'face'>, at: Point): Effect {
  const by = calling ?? 'sword',
    form = anim === 'slash_3n' ? 'narrow' : anim === 'slash_3w' ? 'wide' : undefined,
    style = moves[by],
    reach = form === 'narrow' ? style.thrust : form === 'wide' ? style.wide : style.reach;
  return { type: 'swing', amount: blowOf(anim), x: at.x, z: at.z, to: offset(at, face, reach - 0.2), form, by: by === 'sword' ? undefined : by };
}

/** Only a dry swing is predicted. The three strokes are further apart than this echo window. */
export class SwingLead {
  private last = new Map<string, number>();
  private pose = '';

  reset() {
    this.last.clear();
    this.pose = '';
  }

  private first(e: Effect, now: number) {
    const key = (e.by ?? 'sword') + '/' + e.amount;
    if ((this.last.get(key) ?? -Infinity) + 440 > now) return false;
    this.last.set(key, now);
    return true;
  }

  receive(events: Effect[], now: number) {
    return events.filter(e => e.type !== 'swing' || e.remote || this.first(e, now));
  }

  draw(a: Pose, at: Point, progress: number, now: number): Effect | undefined {
    const combo = blowOf(a.anim);
    if (!combo || !a.hp) {
      this.pose = '';
      return;
    }
    const pose = a.anim + '/' + a.until;
    const by = a.calling ?? 'sword';
    if (progress < combos[by][0].lands || pose === this.pose) return;
    this.pose = pose;
    const e = swung(a, at);
    if (this.first(e, now)) return e;
  }
}

/** The same for the stages of a skill that his own page is sure of, as long as it has begun that use itself. The region's word on
 * them still counts, because it says that he really does it, but it is not drawn or heard again. */
export class SkillLead {
  /** The last two, because the end of one can still be on its way to him when he begins the next. */
  private uses: { lead: Lead; shown: Set<string> }[] = [];

  reset() {
    this.uses = [];
  }
  private first(lead: Lead, { amount, ring, family }: Partial<Effect>) {
    // Of a skill that is for several circles each has a word of its own, and of one that bursts each of its systems.
    const stage = ring ? [amount, ring, family].join() : String(amount);
    let use = this.uses.find((u) => u.lead === lead);
    if (!use) this.uses = [...this.uses.slice(-1), (use = { lead, shown: new Set() })];
    return !use.shown.has(stage) && !!use.shown.add(stage);
  }
  receive(events: Effect[]): Effect[] {
    return events.map((e) => {
      const known = e.type === 'act' && !e.remote && tables[e.by ?? 'sword'].led(e.skill ?? '')?.some(([stage]) => stage === e.amount),
        use = known && this.uses.find(({ lead }) => lead.sure && lead.skill === e.skill && lead.began === e.began);
      return use && !this.first(use.lead, e) ? { ...e, told: 'echo' as const } : e;
    });
  }
  draw({ anim, calling = 'sword', hp }: Pose, lead: Lead | undefined, progress: number): Effect[] {
    const stages = hp && lead?.ahead && lead.skill === anim ? tables[calling].led(anim) : undefined;
    if (!lead || !stages) return [];
    const frame = progress * moveOf({ calling, anim })!.total,
      words = lead.words ?? [{ family: lead.family }];
    return stages
      .filter(([, from]) => frame >= from && frame < from + LATE)
      .flatMap(([amount]) =>
        words.map((said): Effect => ({
          ...{ type: 'act', told: 'ahead', skill: anim, amount, by: calling === 'sword' ? undefined : calling },
          ...{ ...lead.from, to: lead.to },
          ...said,
        })),
      )
      .filter((e) => this.first(lead, e));
  }
}

type Shake = NonNullable<Marks['shake']>;
/** What is left of it for whoever wants the view to move less. */
const soft = 0.038 / jolt.push;
/** Metres that the view goes his way after a blow. */
export function kick(age: number, shake: 'off' | 'soft' | 'full', looks: boolean, { seconds, push = 0 }: Pick<Shake, 'seconds' | 'push'> = jolt) {
  if (!looks || shake === 'off' || age < 0 || age >= seconds) return 0;
  const t = age / seconds;
  return (shake === 'soft' ? soft : 1) * push * Math.sin(t * Math.PI) * (1 - t * t);
}
/** The share of its distance that it goes back instead, quickly, and comes forward again. */
export function stepBack(age: number, shake: 'off' | 'soft' | 'full', looks: boolean, { seconds, back = 0 }: Pick<Shake, 'seconds' | 'back'>) {
  if (!back || !looks || shake === 'off' || age < 0 || age >= seconds) return 0;
  const t = age / seconds,
    out = Math.min(1, t * 4);
  return (shake === 'soft' ? soft : 1) * back * out * (2 - out) * (1 - Math.max(0, (t - 0.25) / 0.75) ** 2) ** 2;
}
/** Metres that it goes up and down instead, after one that shakes the ground and pushes nowhere. */
export function tremble(age: number, shake: 'off' | 'soft' | 'full', looks: boolean, { seconds, push, back }: Pick<Shake, 'seconds' | 'push' | 'back'>) {
  if (push || back || !looks || shake === 'off' || age < 0 || age >= seconds) return 0;
  return (shake === 'soft' ? soft : 1) * 0.055 * Math.sin(age * 76) * (1 - age / seconds) ** 2;
}
