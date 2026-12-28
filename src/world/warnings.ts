import type { Frame, Pose } from './protocol';
import { threatened, windup } from './telegraph';
import { distance } from './shore';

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
    for (const a of actors) {
      if (!a.hp || a.id === self.id || a.warn <= now) continue;
      if (a.kind === 'ronin' && !frame.duel?.opponents.includes(a.id)) continue;
      if (a.kind === 'gate' && a.warn - now > windup('gate')) continue;
      if (a.kind === 'warden' && frame.warden && 'joined' in frame.warden && !frame.warden.joined) continue;
      if (!threatened(a, self, !!frame.aimed?.includes(a.id))) continue;
      this.live.push(a);
      if (this.sounded.get(a.id) === a.warn) continue;
      first.push(a);
      this.sounded.set(a.id, a.warn);
    }
    const urgent = (a: Pose, b: Pose) => a.warn - b.warn || distance(self, a) - distance(self, b);
    this.live.sort(urgent);
    return first.sort(urgent);
  }
}

const compass = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
/** Camera projection in CSS pixels. Keep the label clear of the edges on either aspect. */
export function bearing(x: number, y: number, w: number, h: number) {
  if (x >= 0 && x <= w && y >= 0 && y <= h) return;
  const dx = x - w / 2, dy = y - h / 2;
  const angle = Math.atan2(dy, dx);
  const ratio = Math.min((w * 0.5 - 70) / Math.abs(dx), (h * 0.5 - 40) / Math.abs(dy));
  return { x: w / 2 + dx * ratio, y: h / 2 + dy * ratio, label: compass[(8 + Math.round(angle * 4 / Math.PI)) % 8] };
}

export function gateCue(from: Frame['gate']['phase'] | undefined, to: Frame['gate']) {
  if (!from || from === to.phase) return;
  if (to.phase === 'calling') return 'gong';
  if (from === 'fight' && to.phase === 'rest' && to.result) return to.result === 'won' ? 'clear' : 'death';
}
