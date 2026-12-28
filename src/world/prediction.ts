import { onRoad } from './animals';
import { PARRY, PLAYER } from '../game/config';
import { array, lunge, moves, rush, stride } from './callings';
import { blowOf, HZ, key, type Frame, type Input, type Pose } from './protocol';
import { distance, move, origin, toward, type Point } from './shore';
import { threatened } from './telegraph';

type Action = { seq: number; until: number; anim: string; face: number; expires: number };
const leads = (anim?: string) => anim === 'dash' || anim === 'rush';

/**
 * Lead the local pose between network frames. It owns no combat state. Even a perfect-looking
 * guard still needs an authoritative parry event before it heals or gives feedback.
 */
export class LocalMotion {
  readonly position: Point = { ...origin };
  private action?: Action;
  private received = -Infinity;
  private previousSlash = 0;
  private comboEnd = 0;
  /** How long a dash or a rush carries the fighter, and how fast. */
  private dashEnd = 0;
  private pace: number = PLAYER.dashSpeed;

  reset() {
    this.action = undefined;
    this.received = -Infinity;
    this.dashEnd = this.comboEnd = this.previousSlash = 0;
  }

  receive(f: Frame, self: Pose, now: number) {
    const fresh = now - this.received > 500;
    const pending = this.action;
    if (fresh || f.dead || !self.hp) {
      this.reset();
      this.position.x = self.x;
      this.position.z = self.z;
    } else {
      if (pending && (pending.seq <= f.ack || pending.expires <= now)) {
        if (leads(pending.anim) && self.anim !== pending.anim) this.dashEnd = 0;
        this.action = undefined;
      }
      const leading = now < this.dashEnd && (leads(this.action?.anim) || leads(self.anim));
      const gap = distance(self, this.position);
      const weight = gap > (leading ? PLAYER.dashSpeed * PLAYER.dashDuration + 0.5 : 1.25) ? 1 : leading ? 0 : 0.45;
      this.position.x += (self.x - this.position.x) * weight;
      this.position.z += (self.z - this.position.z) * weight;
    }
    this.received = now;
    if (self.anim.startsWith('slash_')) {
      this.previousSlash = blowOf(self.anim);
      this.comboEnd = self.until + Math.round(HZ * 0.5);
    }
  }

  press(seq: number, data: Input, now: number, f: Frame, self: Pose, actors: Iterable<Pose>) {
    const { keys, x, z } = data;
    if (!seq || !self.hp || f.dead || now - this.received > 150 || !(keys & (key.slash | key.cast | key.dash))) return;
    const tick = f.tick + (f.transit ?? 0) + Math.round(((now - this.received) * HZ) / 1000);
    const begin = (anim: string, seconds: number, face = self.face) => {
      this.action = {
        seq,
        anim,
        face,
        until: tick + Math.round(seconds * HZ),
        expires: now + Math.min(220, seconds * 1000),
      };
    };
    if (keys & key.dash && !f.dash && self.anim !== 'dash' && now >= this.dashEnd) {
      begin('dash', PLAYER.dashDuration, Math.hypot(x, z) > 0.1 ? Math.atan2(x, z) : self.face);
      this.dashEnd = now + PLAYER.dashDuration * 1000;
      this.pace = PLAYER.dashSpeed;
      return;
    }
    if (now < this.dashEnd || self.anim === 'dash' || this.action) return;
    const own = moves[self.calling ?? 'sword'];
    let near: Pose | undefined,
      r = Infinity,
      alarm: Pose | undefined;
    for (const a of actors) {
      if (!a.hp || a.kind === 'ronin' || (a.kind === 'dummy' && !f.held)) continue;
      if (a.kind === 'warden' && f.warden && 'joined' in f.warden && !f.warden.joined) continue;
      const d = distance(self, a);
      if (d < r && d <= own.cast + (a.kind === 'gate' ? 1.6 : 0)) {
        near = a;
        r = d;
      }
      if (
        keys & key.slash &&
        a.kind !== 'gate' &&
        a.warn >= tick &&
        a.warn - tick <= PARRY.notice * HZ &&
        (!alarm || alarm.warn > a.warn) &&
        threatened(a, self, f.aimed?.includes(a.id) ?? false)
      )
        alarm = a;
    }
    if (alarm) begin('guard', PARRY.holds, toward(self, alarm));
    else if (self.until <= tick) {
      if (keys & key.cast && !f.cast && self.calling === 'seal') begin('inscribe', array.lasts, near ? toward(self, near) : self.face);
      else if (keys & key.cast && !f.cast && near) {
        if (self.calling === 'fist') {
          const { face, speed } = lunge(this.position, near, near.kind === 'gate' ? 1.6 : 0);
          begin('rush', rush.lasts, face);
          this.dashEnd = now + rush.travel * 1000;
          this.pace = speed;
        } else begin('cast', 18 / HZ);
      }
      else if (keys & key.slash) {
        const combo = tick < this.comboEnd ? (this.previousSlash % 3) + 1 : 1;
        const lock = near && r <= own.start + (near.kind === 'gate' ? 1.6 : 0);
        begin('slash_' + combo, own.pace[combo - 1], lock && near ? toward(self, near) : self.face);
      }
    }
  }

  advance(dt: number, now: number, axes: Point, f: Frame, self: Pose) {
    if (this.action && this.action.expires <= now) this.action = undefined;
    const pose = this.action ? { ...self, anim: this.action.anim, face: this.action.face, until: this.action.until } : self;
    if (now - this.received > 150 || !self.hp || f.dead) return self;
    if (now < this.dashEnd && leads(pose.anim)) {
      move(this.position, Math.sin(pose.face), Math.cos(pose.face), this.pace * dt, f.area, f.winter, f.iceOpen);
    } else if (pose.anim !== 'dash') {
      const slow = stride(pose.anim);
      move(
        this.position,
        axes.x,
        axes.z,
        PLAYER.speed * dt * slow * (f.riding && onRoad(this.position, f.area, f.winter) ? 1.25 : 1),
        f.area,
        f.winter,
        f.iceOpen,
      );
    }
    return pose;
  }
}
