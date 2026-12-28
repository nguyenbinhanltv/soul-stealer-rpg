import { onRoad } from './animals';
import { PARRY, PLAYER, SLASH } from '../game/config';
import { HZ, key, type Frame, type Input, type Pose } from './protocol';
import { distance, move, origin, toward, type Point } from './shore';
import { threatened } from './telegraph';

type Action = { seq: number; until: number; anim: string; face: number; expires: number };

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
  private dashEnd = 0;
  /** Number of the last command that took him off the animal. */
  private dismount = 0;

  /** Whether to draw him on the animal. Any command but a step takes him off, and his own page need not wait for the
   * region to say so. His way still counts as ridden until then, because the region carries him on as far. */
  riding(f: Frame) {
    return !!f.riding && this.dismount <= f.ack;
  }

  reset() {
    this.action = undefined;
    this.dismount = 0;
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
        if (pending.anim === 'dash' && self.anim !== 'dash') this.dashEnd = 0;
        this.action = undefined;
      }
      const leading = now < this.dashEnd && (this.action?.anim === 'dash' || self.anim === 'dash');
      const gap = distance(self, this.position);
      const weight = gap > (leading ? PLAYER.dashSpeed * PLAYER.dashDuration + 0.5 : 1.25) ? 1 : leading ? 0 : 0.45;
      this.position.x += (self.x - this.position.x) * weight;
      this.position.z += (self.z - this.position.z) * weight;
    }
    this.received = now;
    if (self.anim.startsWith('slash_')) {
      this.previousSlash = Number(self.anim.slice(-1));
      this.comboEnd = self.until + Math.round(HZ * 0.5);
    }
  }

  press(seq: number, data: Input, now: number, f: Frame, self: Pose, actors: Iterable<Pose>) {
    const { keys, x, z } = data;
    if (seq && keys && f.riding) this.dismount = seq;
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
      return;
    }
    if (now < this.dashEnd || self.anim === 'dash' || this.action) return;
    let near: Pose | undefined,
      r = Infinity,
      alarm: Pose | undefined;
    for (const a of actors) {
      if (!a.hp || a.kind === 'ronin' || (a.kind === 'dummy' && !f.held)) continue;
      if (a.kind === 'warden' && f.warden && 'joined' in f.warden && !f.warden.joined) continue;
      const d = distance(self, a);
      if (d < r && d <= 17 + (a.kind === 'gate' ? 1.6 : 0)) {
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
      if (keys & key.cast && !f.cast && near) begin('cast', 18 / HZ);
      else if (keys & key.slash) {
        const combo = tick < this.comboEnd ? (this.previousSlash % 3) + 1 : 1;
        const lock = near && r <= SLASH.triggerRange + 0.5 + (near.kind === 'gate' ? 1.6 : 0);
        begin('slash_' + combo, SLASH.duration[combo - 1], lock && near ? toward(self, near) : self.face);
      }
    }
  }

  advance(dt: number, now: number, axes: Point, f: Frame, self: Pose) {
    if (this.action && this.action.expires <= now) this.action = undefined;
    const pose = this.action ? { ...self, anim: this.action.anim, face: this.action.face, until: this.action.until } : self;
    if (now - this.received > 150 || !self.hp || f.dead) return self;
    if (now < this.dashEnd && pose.anim === 'dash') {
      move(this.position, Math.sin(pose.face), Math.cos(pose.face), PLAYER.dashSpeed * dt, f.area, f.winter, f.iceOpen);
    } else if (pose.anim !== 'dash') {
      const slow = pose.anim.startsWith('slash') ? 0.65 : 1;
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
