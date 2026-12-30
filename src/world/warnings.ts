import { aimedFrom } from './hub';
import { arrives, isLord, lordAmong, strokesIn } from './lords';
import type { Frame, Pose } from './protocol';
import { quake } from './warden';
import { threatened, windup } from './telegraph';
import { distance } from './shore';

/** Every blow on the ground that will find somebody here, as if each of them had its own foe. */
function strokes(frame: Frame, self: Pose, actors: readonly Pose[]): Pose[] {
  const all = strokesIn(frame),
    { duel } = frame,
    from = !all.length ? undefined : duel ? actors.find((a) => duel.opponents.includes(a.id)) : lordAmong(actors);
  return !from ? [] : all.map((s) => ({ ...from, id: 'stroke' + s.id, x: s.x, z: s.z, radius: s.reach, warn: arrives(s, self) ?? 0, until: s.ends }));
}
/** What the whole ground answers to is told from a blow of the body. */
export const loud = (a: Pose) => quake(a) || (isLord(a.kind) && a.radius > 9);

/** One signal on entry into an active threat, with no late playback after a scene change. */
export class Warnings {
  live: Pose[] = [];
  private sounded = new Map<string, number>();
  private tick = -1;
  reset() {
    this.tick = -1;
    this.live = [];
    this.sounded.clear();
  }
  read(frame: Frame, self: Pose, actors: Iterable<Pose>) {
    if (!frame.areaPreview || frame.dead) {
      this.reset();
      return [];
    }
    if (frame.tick < this.tick) return [];
    this.tick = frame.tick;
    const now = frame.tick + (frame.transit ?? 0);
    for (const [id, until] of this.sounded) if (until <= now) this.sounded.delete(id);
    this.live = [];
    const first: Pose[] = [];
    const all = [...actors],
      shown = strokes(frame, self, all);
    for (const a of [...all, ...shown]) {
      if (!a.hp || a.id === self.id || a.warn <= now) continue;
      const onGround = shown.includes(a);
      if (a.kind === 'ronin' && !onGround && (frame.duel?.strokes || !frame.duel?.opponents.includes(a.id))) continue;
      if (a.kind === 'gate' && a.warn - now > windup('gate')) continue;
      if (a.kind === 'warden' && frame.warden && 'joined' in frame.warden && !frame.warden.joined) continue;
      if (!onGround && !isLord(a.kind) && !threatened(a, self, !!frame.aimed?.includes(a.id))) continue;
      this.live.push(a);
      // What runs over the ground meets whoever walks on another tick each time, and is told once all the same.
      const told = onGround || isLord(a.kind) ? a.until : a.warn;
      if (this.sounded.get(a.id) === told) continue;
      first.push(a);
      this.sounded.set(a.id, told);
    }
    const urgent = (a: Pose, b: Pose) => a.warn - b.warn || distance(self, a) - distance(self, b);
    this.live.sort(urgent);
    return first.sort(urgent);
  }
}

/** Camera projection in CSS pixels. Keep the label clear of the edges on either aspect. */
export function bearing(x: number, y: number, w: number, h: number) {
  if (x >= 0 && x <= w && y >= 0 && y <= h) return;
  const dx = x - w / 2, dy = y - h / 2;
  const ratio = Math.min((w * 0.5 - 70) / Math.abs(dx), (h * 0.5 - 40) / Math.abs(dy));
  return { x: w / 2 + dx * ratio, y: h / 2 + dy * ratio, direction: aimedFrom(dx, dy) };
}

export function gateCue(from: Frame['gate']['phase'] | undefined, to: Frame['gate']) {
  if (!from || from === to.phase) return;
  if (to.phase === 'calling') return 'gong';
  if (from === 'fight' && to.phase === 'rest' && to.result) return to.result === 'won' ? 'clear' : 'death';
}
