import { moves } from './callings';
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

export function kick(age: number, shake: 'off' | 'soft' | 'full', looks: boolean) {
  if (!looks || shake === 'off' || age < 0 || age >= jolt.seconds) return 0;
  const t = age / jolt.seconds;
  return (shake === 'soft' ? 0.038 : jolt.push) * Math.sin(t * Math.PI) * (1 - t * t);
}
