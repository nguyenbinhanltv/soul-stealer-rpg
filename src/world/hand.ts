import { moves } from './callings';
import type { Marks } from './frames';
import { combos, jolt } from './moves';
import { blowOf, type Effect, type Pose } from './protocol';
import { offset, type Point } from './shore';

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
    const form = a.anim === 'slash_3n' ? 'narrow' : a.anim === 'slash_3w' ? 'wide' : undefined;
    const style = moves[by];
    const reach = form === 'narrow' ? style.thrust : form === 'wide' ? style.wide : style.reach;
    const e: Effect = {
      type: 'swing', amount: combo, x: at.x, z: at.z, to: offset(at, a.face, reach - 0.2),
      form, by: by === 'sword' ? undefined : by,
    };
    if (this.first(e, now)) return e;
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
/** Metres that it goes up and down instead, after one that shakes the ground and pushes nowhere. */
export function tremble(age: number, shake: 'off' | 'soft' | 'full', looks: boolean, { seconds, push }: Pick<Shake, 'seconds' | 'push'>) {
  if (push || !looks || shake === 'off' || age < 0 || age >= seconds) return 0;
  return (shake === 'soft' ? soft : 1) * 0.055 * Math.sin(age * 76) * (1 - age / seconds) ** 2;
}
